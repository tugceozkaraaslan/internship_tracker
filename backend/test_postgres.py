import os
import unittest
from datetime import date
from contextlib import asynccontextmanager
from unittest.mock import AsyncMock, MagicMock, patch
from uuid import UUID, uuid4

from httpx import ASGITransport, AsyncClient
from sqlalchemy.dialects import postgresql
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.schema import CreateTable

from .config import Settings, load_settings
from .auth import require_user
from .db_schema import applications
from .event_loop import run_backend
from .main import create_app
from .models import Application
from .postgres_store import (
    DatabaseUnavailable, PostgresStore, application_from_row, database_id,
    database_values, parse_database_url,
)
from .test_api import PAYLOAD, test_user


class PostgresConfigurationTests(unittest.TestCase):
    def test_postgres_statements_include_ownership(self):
        async def check():
            store = PostgresStore("postgresql://test.invalid/test")
            user = uuid4()
            record = Application(id=str(uuid4()), **PAYLOAD)
            row = {
                **database_values(record.model_dump(exclude={"id"})),
                "id": UUID(record.id), "user_id": user, "created_order": 1,
            }
            connection = AsyncMock()
            connection.execute.return_value = MagicMock()
            connection.execute.return_value.mappings.return_value = MagicMock()
            connection.execute.return_value.mappings.return_value.one.return_value = row
            connection.execute.return_value.mappings.return_value.one_or_none.return_value = None

            @asynccontextmanager
            async def transaction():
                yield connection

            try:
                with patch.object(store, "transaction", transaction):
                    await store.list(user)
                    await store.get(record.id, user)
                    await store.update(record.id, {"status": "Ret"}, user)
                    await store.delete(record.id, user)
                    await store.create(record, user)
                calls = connection.execute.await_args_list
                self.assertEqual(len(calls), 10)
                for scoped in calls[::2]:
                    self.assertIn("set_config('internship_tracker.user_id', :user_id, true)", str(scoped.args[0]))
                    self.assertEqual(scoped.args[1], {"user_id": str(user)})
                statements = [call.args[0].compile(dialect=postgresql.dialect()) for call in calls[1::2]]
                for query in statements[:4]:
                    self.assertRegex(str(query), r"WHERE .*applications\.user_id =")
                    self.assertIn(user, query.params.values())
                self.assertEqual(statements[4].params["user_id"], user)
            finally:
                await store.close()

        run_backend(check())

    def test_tls_and_psycopg_are_selected(self):
        url = parse_database_url("postgresql://test.invalid/test")
        self.assertEqual(url.drivername, "postgresql+psycopg")
        self.assertEqual(url.query["sslmode"], "require")
        self.assertEqual(url.query["gssencmode"], "disable")
        verified = parse_database_url("postgresql://test.invalid/test?sslmode=verify-full")
        self.assertEqual(verified.query["sslmode"], "verify-full")
        for invalid in ("", "secret-marker", "postgresql://test.invalid/test?sslmode=disable"):
            with self.assertRaises(DatabaseUnavailable) as error:
                parse_database_url(invalid)
            self.assertNotIn("secret-marker", str(error.exception))
            self.assertTrue(error.exception.__suppress_context__)

    def test_schema_and_api_value_conversion(self):
        ddl = str(CreateTable(applications).compile(dialect=postgresql.dialect()))
        self.assertIn("CREATE TABLE internship_tracker.applications", ddl)
        self.assertIn("id UUID", ddl)
        self.assertIn("date DATE", ddl)
        self.assertIn("applications_valid_status", ddl)
        key = uuid4()
        data = {**PAYLOAD, "company": "Kurgusal Test", "notes": "", "url": "", "isDemo": True}
        values = database_values(data)
        self.assertEqual(values["date"], date.fromisoformat(data["date"]))
        self.assertIs(values["is_demo"], True)
        self.assertEqual(application_from_row({**values, "id": key, "created_order": 1}).model_dump(),
                         {**data, "id": str(key)})
        self.assertEqual(database_id(str(key)), key)
        self.assertIsNone(database_id("demo-1"))
        self.assertIsNone(database_id(key.hex))

    def test_database_failure_is_visible_and_never_falls_back_to_ram(self):
        async def check():
            with patch.object(PostgresStore, "check_schema", AsyncMock(side_effect=DatabaseUnavailable("failure"))):
                app = create_app(Settings(data_store="postgres", database_url="postgresql://test.invalid/test"))
                with self.assertRaisesRegex(DatabaseUnavailable, "PostgreSQL başlatılamadı"):
                    async with app.router.lifespan_context(app):
                        self.fail("App started after PostgreSQL connection failure")

            with (
                patch.object(PostgresStore, "check_schema", AsyncMock()),
                patch.object(PostgresStore, "list", AsyncMock(side_effect=DatabaseUnavailable("PostgreSQL işlemi tamamlanamadı."))),
            ):
                app = create_app(Settings(data_store="postgres", database_url="postgresql://test.invalid/test"))
                app.dependency_overrides[require_user] = test_user
                async with app.router.lifespan_context(app):
                    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://testserver") as client:
                        response = await client.get("/applications")
                self.assertEqual(response.status_code, 503)
                self.assertEqual(response.json(), {"detail": "PostgreSQL işlemi tamamlanamadı."})

        run_backend(check())

    def test_transaction_failure_is_sanitized_and_exits_with_error(self):
        async def check():
            store = PostgresStore("postgresql://test.invalid/test")
            transaction = AsyncMock()
            transaction.__aexit__.return_value = False
            fault = SQLAlchemyError("sensitive connection details")
            try:
                with patch.object(type(store.engine), "begin", return_value=transaction):
                    with self.assertRaises(DatabaseUnavailable) as error:
                        async with store.transaction():
                            raise fault
                self.assertNotIn("sensitive connection details", str(error.exception))
                self.assertTrue(error.exception.__suppress_context__)
                self.assertIs(transaction.__aexit__.await_args.args[1], fault)
            finally:
                await store.close()

        run_backend(check())


@unittest.skipUnless(os.environ.get("TRACKER_RUN_POSTGRES_TESTS") == "1",
                     "Canlı PostgreSQL testi açıkça etkinleştirilmedi.")
class LivePostgresTests(unittest.TestCase):
    def setUp(self):
        self.settings = load_settings()
        self.assertEqual(self.settings.data_store, "postgres")
        self.assertTrue(self.settings.database_url not in {"", "..."}, "DATABASE_URL gerekli.")

    def test_connection(self):
        async def check():
            app = create_app(self.settings)
            async with app.router.lifespan_context(app):
                async with AsyncClient(transport=ASGITransport(app=app), base_url="http://testserver") as client:
                    health = await client.get("/health")
                    self.assertEqual(health.status_code, 200)
                    self.assertEqual(health.json(), {"status": "ok"})

        run_backend(check())

    def test_crud_persists_across_backend_instances(self):
        token_a = os.environ.get("TRACKER_TEST_ACCESS_TOKEN_A")
        token_b = os.environ.get("TRACKER_TEST_ACCESS_TOKEN_B")
        if not token_a or not token_b:
            self.skipTest("İki kurgusal test hesabının access token'ları gerekli.")
        headers = {"Authorization": f"Bearer {token_a}"}
        other_headers = {"Authorization": f"Bearer {token_b}"}

        async def check():
            marker = f"Kurgusal test {uuid4()}"
            path = None
            try:
                first = create_app(self.settings)
                async with first.router.lifespan_context(first):
                    async with AsyncClient(transport=ASGITransport(app=first), base_url="http://testserver", headers=headers) as client:
                        created = await client.post("/applications", json={**PAYLOAD, "company": marker, "isDemo": True})
                        self.assertEqual(created.status_code, 201)
                        record = created.json()
                        path = "/applications/" + record["id"]
                        self.assertEqual(UUID(record["id"]).version, 4)
                        self.assertEqual(record["company"], marker)

                second = create_app(self.settings)
                async with second.router.lifespan_context(second):
                    async with AsyncClient(transport=ASGITransport(app=second), base_url="http://testserver", headers=headers) as client:
                        fetched = await client.get(path)
                        self.assertEqual(fetched.status_code, 200)
                        self.assertEqual(fetched.json(), record)
                        other_read = await client.get(path, headers=other_headers)
                        self.assertEqual(other_read.status_code, 404)
                        other_update = await client.patch(path, headers=other_headers, json={"status": "Ret"})
                        self.assertEqual(other_update.status_code, 404)
                        other_delete = await client.delete(path, headers=other_headers)
                        self.assertEqual(other_delete.status_code, 404)
                        changed = await client.patch(path, json={"status": "Mülakat"})
                        self.assertEqual(changed.status_code, 200)
                        self.assertEqual(changed.json(), {**record, "status": "Mülakat"})
                        deleted = await client.delete(path)
                        self.assertEqual(deleted.status_code, 204)
                        self.assertEqual((await client.get(path)).status_code, 404)
                        path = None
            finally:
                if path is not None:
                    cleanup = create_app(self.settings)
                    async with cleanup.router.lifespan_context(cleanup):
                        async with AsyncClient(transport=ASGITransport(app=cleanup), base_url="http://testserver", headers=headers) as client:
                            response = await client.delete(path)
                            self.assertIn(response.status_code, {204, 404}, f"Test kaydı temizlenemedi: {path}")

        run_backend(check())

import unittest
from uuid import UUID

from httpx import ASGITransport, AsyncClient

from backend.config import Settings
from backend.auth import require_user
from backend.main import create_app

PAYLOAD = {
    "company": " Pusula Atölye ",
    "position": "Frontend Stajyeri",
    "country": "Türkiye",
    "date": "2026-11-21",
    "status": "Başvurulacak",
}

TEST_USER_ID = UUID("7319ccfc-0332-4f22-9ef8-e3cfd957ddc4")


async def test_user():
    return TEST_USER_ID


class ApplicationApiTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.client = await self.enterAsyncContext(self.make_client())

    @staticmethod
    def make_client() -> AsyncClient:
        app = create_app(Settings())
        app.dependency_overrides[require_user] = test_user
        transport = ASGITransport(app=app)
        return AsyncClient(transport=transport, base_url="http://testserver")

    async def test_health_and_initially_empty_list(self):
        health = await self.client.get("/health")
        self.assertEqual(health.status_code, 200)
        self.assertEqual(health.json(), {"status": "ok"})
        self.assertEqual(health.headers["Cache-Control"], "no-store")
        listing = await self.client.get("/applications")
        self.assertEqual(listing.status_code, 200)
        self.assertEqual(listing.json(), [])

    async def test_create_read_patch_delete(self):
        created = await self.client.post("/applications", json=PAYLOAD)
        self.assertEqual(created.status_code, 201)
        record = created.json()
        self.assertEqual(UUID(record["id"]).version, 4)
        self.assertEqual(record["company"], PAYLOAD["company"].strip())
        self.assertEqual(record["url"], "")
        self.assertEqual(record["notes"], "")
        self.assertIs(record["isDemo"], False)
        path = "/applications/" + record["id"]

        fetched = await self.client.get(path)
        self.assertEqual(fetched.status_code, 200)
        self.assertEqual(fetched.json(), record)
        self.assertEqual((await self.client.get("/applications")).json(), [record])

        patched = await self.client.patch(path, json={"status": "Mülakat", "notes": "Görüşme"})
        self.assertEqual(patched.status_code, 200)
        self.assertEqual(patched.json(), {**record, "status": "Mülakat", "notes": "Görüşme"})
        cleared = await self.client.patch(path, json={"notes": ""})
        self.assertEqual(cleared.json()["notes"], "")

        deleted = await self.client.delete(path)
        self.assertEqual(deleted.status_code, 204)
        self.assertEqual(deleted.content, b"")
        self.assertEqual((await self.client.get(path)).status_code, 404)
        self.assertEqual((await self.client.get("/applications")).json(), [])

    async def test_invalid_create_returns_422_and_creates_nothing(self):
        for invalid in (
            {}, {**PAYLOAD, "company": " "}, {**PAYLOAD, "date": "2026-02-30"},
            {**PAYLOAD, "date": "2026-11-21T00:00:00"}, {**PAYLOAD, "status": "Kabul"},
            {**PAYLOAD, "url": "ftp://example.com"}, {**PAYLOAD, "notes": "a" * 3001},
            {**PAYLOAD, "id": "demo-1"}, {**PAYLOAD, "isDemo": "true"},
        ):
            with self.subTest(fields=list(invalid)):
                response = await self.client.post("/applications", json=invalid)
                self.assertEqual(response.status_code, 422)
        self.assertEqual((await self.client.get("/applications")).json(), [])

    async def test_invalid_patch_returns_422_and_preserves_record(self):
        record = (await self.client.post("/applications", json=PAYLOAD)).json()
        path = "/applications/" + record["id"]
        for invalid in ({"status": None}, {"country": ""}, {"id": "new-id"}, {"notes": 123}):
            with self.subTest(payload=invalid):
                response = await self.client.patch(path, json=invalid)
                self.assertEqual(response.status_code, 422)
        self.assertEqual((await self.client.get(path)).json(), record)

    async def test_unknown_id_returns_404_for_read_update_delete(self):
        path = "/applications/demo-1"
        self.assertEqual((await self.client.get(path)).status_code, 404)
        self.assertEqual((await self.client.patch(path, json={"status": "Teklif"})).status_code, 404)
        self.assertEqual((await self.client.delete(path)).status_code, 404)

    async def test_new_app_instance_has_no_previous_records(self):
        await self.client.post("/applications", json=PAYLOAD)
        async with self.make_client() as fresh_client:
            self.assertEqual((await fresh_client.get("/applications")).json(), [])

    async def test_cors_allows_vite_origin_and_rejects_other_origins_and_methods(self):
        headers = {
            "Origin": "http://127.0.0.1:5173",
            "Access-Control-Request-Method": "PATCH",
            "Access-Control-Request-Headers": "Content-Type, Authorization",
        }
        allowed = await self.client.options("/applications/example", headers=headers)
        self.assertEqual(allowed.status_code, 200)
        self.assertEqual(allowed.headers["access-control-allow-origin"], headers["Origin"])
        self.assertNotIn("access-control-allow-credentials", allowed.headers)
        denied_origin = await self.client.options(
            "/applications/example", headers={**headers, "Origin": "http://localhost:5173"}
        )
        self.assertEqual(denied_origin.status_code, 400)
        self.assertNotIn("access-control-allow-origin", denied_origin.headers)
        denied_method = await self.client.options(
            "/applications/example", headers={**headers, "Access-Control-Request-Method": "PUT"}
        )
        self.assertEqual(denied_method.status_code, 400)

    async def test_swagger_and_openapi_are_served(self):
        self.assertEqual((await self.client.get("/docs")).status_code, 200)
        schema = (await self.client.get("/openapi.json")).json()
        self.assertEqual(set(schema["paths"]["/applications/{id}"]), {"get", "patch", "delete"})

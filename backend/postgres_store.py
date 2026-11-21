from contextlib import asynccontextmanager
from datetime import date
from uuid import UUID

from psycopg import Error as PsycopgError
from pydantic import ValidationError
from sqlalchemy import delete, insert, select, text, update
from sqlalchemy.engine import make_url
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.schema import CreateSchema

from .db_schema import SCHEMA, applications, metadata
from .models import Application, ApplicationPatch


class DatabaseUnavailable(RuntimeError):
    pass


def parse_database_url(value: str):
    try:
        url = make_url(value)
        if url.drivername not in {"postgresql", "postgresql+psycopg"} or not url.host:
            raise ValueError
        sslmode = url.query.get("sslmode", "require")
        if sslmode not in {"require", "verify-ca", "verify-full"}:
            raise ValueError
    except (SQLAlchemyError, TypeError, ValueError):
        # The original error can contain the connection URL.
        raise DatabaseUnavailable("Geçerli bir PostgreSQL DATABASE_URL ve TLS ayarı gerekli.") from None
    return url.set(drivername="postgresql+psycopg").update_query_dict(
        {"sslmode": sslmode, "gssencmode": "disable"}
    )


def database_id(value: str) -> UUID | None:
    try:
        id = UUID(value)
    except ValueError:
        return None
    return id if str(id) == value else None


def database_values(values: dict) -> dict:
    result = dict(values)
    if "date" in result:
        result["date"] = date.fromisoformat(result["date"])
    if "isDemo" in result:
        result["is_demo"] = result.pop("isDemo")
    return result


def application_from_row(row) -> Application:
    values = dict(row)
    values.pop("created_order")
    values.pop("user_id", None)
    values["id"] = str(values["id"])
    values["date"] = values["date"].isoformat()
    values["isDemo"] = values.pop("is_demo")
    return Application.model_validate(values)


class PostgresStore:
    def __init__(self, database_url: str):
        url = parse_database_url(database_url)
        try:
            self.engine = create_async_engine(
                url,
                connect_args={"connect_timeout": 5},
                pool_size=2,
                max_overflow=0,
                pool_timeout=5,
                pool_pre_ping=True,
                hide_parameters=True,
            )
        except (SQLAlchemyError, ImportError, ValueError):
            raise DatabaseUnavailable("PostgreSQL sürücüsü veya bağlantı ayarı geçersiz.") from None

    @asynccontextmanager
    async def transaction(self):
        try:
            async with self.engine.begin() as connection:
                yield connection
        except (SQLAlchemyError, PsycopgError, OSError, ValueError, ValidationError):
            raise DatabaseUnavailable("PostgreSQL işlemi tamamlanamadı.") from None

    async def initialize(self):
        async with self.transaction() as connection:
            await connection.execute(CreateSchema(SCHEMA, if_not_exists=True))
            await connection.run_sync(metadata.create_all, checkfirst=True)

    async def check_schema(self, *, require_ownership: bool = True):
        async with self.transaction() as connection:
            if not require_ownership:
                await connection.execute(select(applications.c.id).limit(0))
                return
            await connection.execute(select(applications).limit(0))
            result = await connection.execute(text("""
                SELECT relrowsecurity AND (
                    SELECT count(*) = 2 FROM pg_constraint
                    WHERE conrelid = c.oid
                    AND conname IN ('applications_user_id_fkey', 'applications_owner_required')
                )
                FROM pg_class c WHERE c.oid = 'internship_tracker.applications'::regclass
            """))
            if not result.scalar_one():
                raise DatabaseUnavailable("Başvuru sahipliği migration'ı gerekli.")

    async def check(self):
        async with self.transaction() as connection:
            await connection.execute(text("SELECT 1"))

    async def close(self):
        try:
            await self.engine.dispose()
        except SQLAlchemyError:
            raise DatabaseUnavailable("PostgreSQL bağlantı havuzu kapatılamadı.") from None

    async def list(self, user_id: UUID) -> list[Application]:
        async with self.transaction() as connection:
            result = await connection.execute(
                select(applications).where(applications.c.user_id == user_id).order_by(applications.c.created_order)
            )
            return [application_from_row(row) for row in result.mappings()]

    async def get(self, id: str, user_id: UUID) -> Application | None:
        key = database_id(id)
        if key is None:
            return None
        async with self.transaction() as connection:
            result = await connection.execute(select(applications).where(
                applications.c.id == key, applications.c.user_id == user_id,
            ))
            row = result.mappings().one_or_none()
            return application_from_row(row) if row is not None else None

    async def create(self, application: Application, user_id: UUID) -> Application:
        values = database_values(application.model_dump(exclude={"id"}))
        async with self.transaction() as connection:
            result = await connection.execute(
                insert(applications).values(id=UUID(application.id), user_id=user_id, **values).returning(applications)
            )
            return application_from_row(result.mappings().one())

    async def update(self, id: str, changes: ApplicationPatch, user_id: UUID) -> Application | None:
        key = database_id(id)
        if key is None:
            return None
        if not changes:
            return await self.get(id, user_id)
        async with self.transaction() as connection:
            result = await connection.execute(
                update(applications).where(applications.c.id == key, applications.c.user_id == user_id)
                .values(**database_values(changes)).returning(applications)
            )
            row = result.mappings().one_or_none()
            return application_from_row(row) if row is not None else None

    async def delete(self, id: str, user_id: UUID) -> bool:
        key = database_id(id)
        if key is None:
            return False
        async with self.transaction() as connection:
            result = await connection.execute(
                delete(applications).where(
                    applications.c.id == key, applications.c.user_id == user_id,
                ).returning(applications.c.id)
            )
            return result.scalar_one_or_none() is not None

import logging
from contextlib import asynccontextmanager
from typing import Annotated
from uuid import UUID, uuid4

from fastapi import Depends, FastAPI, HTTPException, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .config import Settings, load_settings
from .auth import SupabaseAuth, require_user
from .models import Application, ApplicationCreate, ApplicationId, ApplicationPatch
from .postgres_store import DatabaseUnavailable, PostgresStore
from .store import MemoryStore

CurrentUser = Annotated[UUID, Depends(require_user)]


def create_app(settings: Settings) -> FastAPI:
    postgres = settings.data_store == "postgres"
    store = PostgresStore(settings.database_url) if postgres else MemoryStore()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        if not postgres:
            yield
            return
        try:
            await store.check_schema()
            yield
        except DatabaseUnavailable:
            raise DatabaseUnavailable(
                "PostgreSQL başlatılamadı. Bağlantıyı, şemayı ve sınırlı RLS backend rolünü kontrol edin."
            ) from None
        finally:
            await store.close()

    app = FastAPI(
        title="Internship Tracker API",
        description="Başvurular PostgreSQL'de tutulur." if postgres else
        "Başvurular RAM'de tutulur ve sunucu yeniden başlatılırsa kaybolur.",
        lifespan=lifespan,
    )
    app.state.auth = SupabaseAuth(settings.supabase_url, settings.supabase_publishable_key)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.cors_origins),
        allow_methods=["GET", "POST", "PATCH", "DELETE"],
        allow_headers=["Content-Type", "Authorization"],
    )
    not_found = {404: {"description": "Başvuru bulunamadı."}}

    @app.middleware("http")
    async def response_headers(request: Request, call_next):
        response = await call_next(request)
        response.headers["Cache-Control"] = "no-store"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "no-referrer"
        return response

    @app.exception_handler(DatabaseUnavailable)
    async def database_error(request: Request, error: DatabaseUnavailable) -> JSONResponse:
        logging.getLogger("uvicorn.error").warning("Başvuru veritabanı kullanılamıyor.")
        return JSONResponse(status_code=503, content={"detail": "PostgreSQL işlemi tamamlanamadı."})

    def require_application(application: Application | None) -> Application:
        if application is None:
            raise HTTPException(status_code=404, detail="Başvuru bulunamadı.")
        return application

    @app.get("/health")
    async def health() -> dict[str, str]:
        await store.check()
        return {"status": "ok"}

    @app.get("/applications")
    async def list_applications(user_id: CurrentUser) -> list[Application]:
        return await store.list(user_id)

    @app.get("/applications/{id}", responses=not_found)
    async def get_application(id: ApplicationId, user_id: CurrentUser) -> Application:
        return require_application(await store.get(id, user_id))

    @app.post("/applications", status_code=status.HTTP_201_CREATED)
    async def create_application(payload: ApplicationCreate, user_id: CurrentUser) -> Application:
        application = Application(id=str(uuid4()), **payload.model_dump())
        return await store.create(application, user_id)

    @app.patch("/applications/{id}", responses=not_found)
    async def update_application(id: ApplicationId, payload: ApplicationPatch, user_id: CurrentUser) -> Application:
        return require_application(await store.update(id, payload, user_id))

    @app.delete("/applications/{id}", status_code=status.HTTP_204_NO_CONTENT, responses=not_found)
    async def delete_application(id: ApplicationId, user_id: CurrentUser) -> Response:
        if not await store.delete(id, user_id):
            raise HTTPException(status_code=404, detail="Başvuru bulunamadı.")
        return Response(status_code=status.HTTP_204_NO_CONTENT)

    return app


settings = load_settings()
app = create_app(settings)


if __name__ == "__main__":
    import uvicorn

    from .event_loop import run_backend

    server = uvicorn.Server(uvicorn.Config(app, host=settings.host, port=settings.port,
                                          workers=1, access_log=not settings.production))
    run_backend(server.serve())

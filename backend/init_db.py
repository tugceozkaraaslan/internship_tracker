from .config import load_settings
from .event_loop import run_backend
from .postgres_store import DatabaseUnavailable, PostgresStore


async def initialize():
    settings = load_settings()
    if settings.data_store != "postgres":
        raise SystemExit("Şema kurulumu için DATA_STORE=postgres seçin.")

    store = PostgresStore(settings.database_url)
    try:
        await store.initialize()
        await store.check_schema(require_ownership=False)
    finally:
        await store.close()


if __name__ == "__main__":
    try:
        run_backend(initialize())
    except DatabaseUnavailable:
        raise SystemExit("PostgreSQL şeması hazırlanamadı. Bağlantı, TLS ve şema izinlerini kontrol edin.") from None
    print("Temel şema hazır. Auth için sahiplik migration'ını ayrıca inceleyin.")

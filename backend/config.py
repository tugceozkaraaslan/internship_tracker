import os
from dataclasses import dataclass, field
from pathlib import Path
from urllib.parse import urlsplit

from dotenv import dotenv_values

from .auth import valid_auth_config
from .postgres_store import parse_database_url


@dataclass(frozen=True)
class Settings:
    host: str = "127.0.0.1"
    port: int = 8000
    cors_origins: tuple[str, ...] = ("http://127.0.0.1:5173",)
    data_store: str = "memory"
    database_url: str = field(default="", repr=False)
    supabase_url: str = ""
    supabase_publishable_key: str = field(default="", repr=False)
    production: bool = False


def load_settings() -> Settings:
    defaults = Settings()
    file_values = dotenv_values(Path(__file__).with_name(".env"), interpolate=False)

    def value(key: str, default: str) -> str:
        return os.environ.get(key, file_values.get(key) or default).strip()

    environment = value("TRACKER_ENV", "development")
    if environment not in {"development", "production"}:
        raise ValueError("TRACKER_ENV development veya production olmalıdır.")
    production = environment == "production"
    host = value("TRACKER_HOST", "0.0.0.0" if production else defaults.host)
    if host not in {"127.0.0.1", "localhost", "::1"} and not (production and host == "0.0.0.0"):
        raise ValueError("TRACKER_HOST yerel bir loopback adresi olmalıdır.")

    port = int(value("PORT", value("TRACKER_PORT", str(defaults.port))) if production
               else value("TRACKER_PORT", str(defaults.port)))
    if not 1 <= port <= 65535:
        raise ValueError("TRACKER_PORT 1 ile 65535 arasında olmalıdır.")

    origin_value = value("TRACKER_CORS_ORIGINS", ",".join(defaults.cors_origins))
    origins = tuple(origin.strip() for origin in origin_value.split(",") if origin.strip())
    for origin in origins:
        parsed = urlsplit(origin)
        if (
            parsed.scheme not in {"http", "https"}
            or not parsed.hostname
            or parsed.username is not None
            or "*" in origin
            or any(char.isspace() for char in origin)
            or origin != f"{parsed.scheme}://{parsed.netloc}"
        ):
            raise ValueError("TRACKER_CORS_ORIGINS yalnızca tam HTTP(S) origin adresleri alır.")
        # Geçersiz portlarda urlsplit'in doğrulamasını çalıştırır.
        if parsed.port == 0:
            raise ValueError("CORS origin portu sıfır olamaz.")

    data_store = value("DATA_STORE", defaults.data_store)
    if data_store not in {"memory", "postgres"}:
        raise ValueError("DATA_STORE memory veya postgres olmalıdır.")

    database_url = value("DATABASE_URL", "")
    project_url = value("SUPABASE_URL", "").rstrip("/")
    public_key = value("SUPABASE_PUBLISHABLE_KEY", "")
    if production:
        if data_store != "postgres" or not database_url:
            raise ValueError("Production ortamı kalıcı PostgreSQL bağlantısı gerektirir.")
        if parse_database_url(database_url).query["sslmode"] != "verify-full":
            raise ValueError("Production DATABASE_URL sslmode=verify-full gerektirir.")
        if not origins or any(urlsplit(origin).scheme != "https" for origin in origins):
            raise ValueError("Production için HTTPS frontend origin gerekli.")
        if not valid_auth_config(project_url, public_key):
            raise ValueError("Production Supabase Auth ayarları eksik veya geçersiz.")
    return Settings(
        host=host,
        port=port,
        cors_origins=origins,
        data_store=data_store,
        database_url=database_url,
        supabase_url=project_url,
        supabase_publishable_key=public_key,
        production=production,
    )

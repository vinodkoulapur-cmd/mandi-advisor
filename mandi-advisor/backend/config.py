import secrets
from functools import lru_cache
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


def normalize_db_url(url: str) -> str:
    cleaned = (url or "").strip()
    if cleaned.startswith("postgres://"):
        return cleaned.replace("postgres://", "postgresql+psycopg2://", 1)
    if cleaned.startswith("postgresql://") and "+psycopg2" not in cleaned:
        return cleaned.replace("postgresql://", "postgresql+psycopg2://", 1)
    return cleaned


class Settings(BaseSettings):
    APP_NAME: str = "Mandi Advisor"
    APP_ENV: str = "development"
    SECRET_KEY: str = secrets.token_urlsafe(48)
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173"
    CORS_ORIGIN_REGEX: str = ""
    FRONTEND_URL: str = ""

    DATABASE_URL: str = "sqlite:///./mandi_advisor.db"
    ADMIN_SEED_PASSWORD: str = ""

    DATA_GOV_IN_API_KEY: str = ""
    AGMARKNET_RESOURCE_ID: str = "9ef84268-d588-465a-a308-a864a43d0070"
    ENAM_API_BASE_URL: str = ""

    OSRM_BASE_URL: str = "https://router.project-osrm.org"

    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = ""

    TWILIO_ACCOUNT_SID: str = ""
    TWILIO_AUTH_TOKEN: str = ""
    TWILIO_SMS_FROM: str = ""
    TWILIO_WHATSAPP_FROM: str = ""

    UPLOAD_DIR: str = "uploads"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def normalized_database_url(self) -> str:
        return normalize_db_url(self.DATABASE_URL)

    @property
    def cors_origins_list(self) -> List[str]:
        origins = [origin.strip().rstrip("/") for origin in self.CORS_ORIGINS.split(",") if origin.strip()]
        if self.FRONTEND_URL:
            f_url = self.FRONTEND_URL.strip().rstrip("/")
            if f_url and not f_url.startswith("http"):
                f_url = f"https://{f_url}"
            if f_url not in origins:
                origins.append(f_url)
        return origins


@lru_cache
def get_settings() -> Settings:
    return Settings()

import functools

from pydantic import PostgresDsn
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings."""

    APP_ENV: str = "development"
    DEBUG: bool = True
    SECRET_KEY: str
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 10080

    DATABASE_URL: PostgresDsn | str

    GOOGLE_CLIENT_ID: str = ""

    COVER_UPLOAD_BUCKET: str = ""

    AI_PROJECT: str = ""
    AI_MODEL: str = "gemini-3.5-flash-lite"

    LOG_LEVEL: str = "INFO"

    model_config = SettingsConfigDict(
        env_file=(".env", ".env.local"), case_sensitive=True, extra="ignore"
    )


@functools.lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Read application settings once and share the instance."""
    return Settings()

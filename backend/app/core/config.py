# ==========================================================================
# PURPOSE: CONFIG SETTINGS
# ==========================================================================
# IMPORTS & MODULE LOADING
# ==========================================================================
from functools import lru_cache

from pydantic import AliasChoices, Field
from pydantic_settings import BaseSettings, SettingsConfigDict


# ==========================================================================
# CLASSES / DATA STRUCTURE: Settings
# ==========================================================================
class Settings(BaseSettings):
    # ---------------------- APP CONFIG ----------------------
    APP_NAME: str = "Tour Management"
    ENV: str = "development"
    LOG_LEVEL: str = "INFO"
    API_V1_PREFIX: str = "/api/v1"
    CORS_ORIGINS: list[str] = ["http://localhost:5173"]
    # ---------------------- SELECT DATABASE ----------------------
    DATABASE_URL: str = ""

    # ---------------------- SUPABASE AUTH ----------------------
    SUPABASE_URL: str = ""
    SUPABASE_JWT_SECRET: str = Field(
        "", validation_alias=AliasChoices("SUPABASE_JWT_SECRET", "SUPABASE_JWT_KEY")
    )
    SUPABASE_JWT_AUDIENCE: str = "authenticated"
    SUPABASE_SECRET_KEY: str = ""
    ADMIN_JWT_SECRET: str = ""

    # ---------------------- AUTH DEVELOPMENT MODE ----------------------
    AUTH_DEV_BYPASS: bool = True
    AUTH_DEV_USER_ID: str = "quan_123"
    AUTH_DEV_USER_EMAIL: str = "quanhoang1026@gmail.com"
    PAYMENT_WEBHOOK_SECRETS: dict[str, str] = {}

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")


# ==========================================================================
# MAIN SETTINGS
# ==========================================================================
@lru_cache(maxsize=3)
def get_settings() -> Settings:
    return Settings()


settings = get_settings()

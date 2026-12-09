import logging

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


# Placeholder secrets that ship in this repo; never acceptable outside local development.
_KNOWN_WEAK_SECRETS = {
    "development-only-change-me",
    "replace-with-long-random-secret",
    "change-me",
    "secret",
}
_DEV_ENVIRONMENTS = {"development", "dev", "local", "test"}
_MIN_SECRET_LENGTH = 32


class Settings(BaseSettings):
    # "development" (default) or "production"/"staging". Set ENVIRONMENT=production on every deploy.
    environment: str = "development"
    database_url: str = "postgresql+psycopg://groupchat:groupchat-local-password@localhost:5432/groupchat"
    redis_url: str = "redis://redis:6379/0"
    jwt_secret_key: str = "development-only-change-me"
    access_token_minutes: int = 30
    # Absolute cap on a refreshed session: POST /api/auth/refresh stops working this long after sign-in.
    session_max_days: int = 30
    frontend_origins: str = "http://localhost:5173"

    # Upload storage. Local disk by default; set S3_BUCKET + S3_PUBLIC_BASE_URL to use any
    # S3-compatible service (AWS S3, Cloudflare R2, MinIO, DigitalOcean Spaces, ...).
    s3_bucket: str = ""
    s3_endpoint_url: str = ""  # leave empty for AWS; e.g. https://<account>.r2.cloudflarestorage.com for R2
    s3_region: str = "auto"
    s3_access_key_id: str = ""
    s3_secret_access_key: str = ""
    s3_public_base_url: str = ""  # public URL of the bucket / CDN, e.g. https://cdn.example.com

    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_from: str = ""
    smtp_from_name: str = "Gather Chat"
    smtp_tls: bool = False

    model_config = SettingsConfigDict(env_file=".env", extra="ignore", case_sensitive=False)

    @field_validator("database_url", mode="before")
    @classmethod
    def normalize_database_url(cls, value: str) -> str:
        value = str(value)
        if value.startswith("postgres://"):
            return value.replace("postgres://", "postgresql+psycopg://", 1)
        if value.startswith("postgresql://"):
            return value.replace("postgresql://", "postgresql+psycopg://", 1)
        return value

    @model_validator(mode="after")
    def require_strong_jwt_secret(self) -> "Settings":
        weak = self.jwt_secret_key in _KNOWN_WEAK_SECRETS or len(self.jwt_secret_key) < _MIN_SECRET_LENGTH
        if not weak:
            return self
        if self.environment.strip().lower() in _DEV_ENVIRONMENTS:
            logging.getLogger("app.config").warning(
                "JWT_SECRET_KEY is a placeholder or shorter than %d characters. "
                "This is only tolerated because ENVIRONMENT=%s.", _MIN_SECRET_LENGTH, self.environment,
            )
            return self
        raise ValueError(
            f"JWT_SECRET_KEY must be a random value of at least {_MIN_SECRET_LENGTH} characters when "
            f"ENVIRONMENT={self.environment!r}. Generate one with: "
            "python -c \"import secrets; print(secrets.token_urlsafe(48))\""
        )

    @property
    def s3_enabled(self) -> bool:
        return bool(self.s3_bucket and self.s3_public_base_url)

    @property
    def cors_origins(self) -> list[str]:
        return [origin.strip().rstrip("/") for origin in self.frontend_origins.split(",") if origin.strip()]

    @property
    def allow_all_origins(self) -> bool:
        return "*" in self.frontend_origins.split(",") or self.frontend_origins.strip() == "*"


settings = Settings()

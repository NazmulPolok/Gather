from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    database_url: str = "postgresql+psycopg://groupchat:groupchat-local-password@localhost:5432/groupchat"
    redis_url: str = "redis://redis:6379/0"
    jwt_secret_key: str = "development-only-change-me"
    access_token_minutes: int = 30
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

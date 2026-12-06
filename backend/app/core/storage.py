"""Upload storage: local disk (default) or any S3-compatible bucket.

Database values stay ``/uploads/<folder>/<file>`` in both modes, so switching
storage never needs a data migration of URLs. In S3 mode the API redirects
``/uploads/...`` to ``S3_PUBLIC_BASE_URL`` (see ``app.main``).
"""
from functools import lru_cache
import logging
import os
import mimetypes
from pathlib import Path

from app.core.config import settings

logger = logging.getLogger("app.storage")

# One place for the uploads folder. UPLOAD_ROOT can override it (the test suite uses a temp dir).
UPLOAD_ROOT = Path(os.environ.get("UPLOAD_ROOT") or Path(__file__).resolve().parent.parent.parent / "uploads")


@lru_cache(maxsize=1)
def _s3_client():
    try:
        import boto3
        from botocore.config import Config
    except ImportError as exc:  # pragma: no cover - depends on the install
        raise RuntimeError("S3 storage is configured but boto3 is not installed (pip install '.[s3]')") from exc
    return boto3.client(
        "s3",
        endpoint_url=settings.s3_endpoint_url or None,
        region_name=settings.s3_region or None,
        aws_access_key_id=settings.s3_access_key_id or None,
        aws_secret_access_key=settings.s3_secret_access_key or None,
        config=Config(signature_version="s3v4", retries={"max_attempts": 3}),
    )


def object_key(path: Path) -> str:
    """Key of a file under the uploads root, e.g. ``posts/abc.mp4``."""
    return path.resolve().relative_to(UPLOAD_ROOT.resolve()).as_posix()


def public_url_for(key: str) -> str:
    return f"{settings.s3_public_base_url.rstrip('/')}/{key}"


def _upload_file_to_s3(path: Path) -> None:
    key = object_key(path)
    content_type = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
    _s3_client().upload_file(
        str(path),
        settings.s3_bucket,
        key,
        ExtraArgs={"ContentType": content_type, "CacheControl": "public, max-age=31536000, immutable"},
    )


def save_upload(dest: Path, contents: bytes) -> None:
    """Persist an uploaded file. ``dest`` is a path inside the uploads folder."""
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(contents)
    publish_upload(dest)


def publish_upload(dest: Path) -> None:
    """Move a finished local file to the bucket (no-op in local mode)."""
    if not settings.s3_enabled:
        return
    _upload_file_to_s3(dest)
    dest.unlink(missing_ok=True)


def delete_remote(folder: str, filename: str) -> None:
    """Delete an object from the bucket (no-op in local mode)."""
    if not settings.s3_enabled:
        return
    try:
        _s3_client().delete_object(Bucket=settings.s3_bucket, Key=f"{folder}/{filename}")
    except Exception:  # deleting is best-effort, like the local variant
        logger.warning("Could not delete %s/%s from bucket", folder, filename, exc_info=True)

"""Test harness.

Runs against a real PostgreSQL database whose name must end in ``_test``. By default it is derived
from DATABASE_URL (``groupchat`` -> ``groupchat_test``) and created on first run; override it with
TEST_DATABASE_URL. The schema is built by ``alembic upgrade head``, so every run also proves the
migrations work on an empty database. Redis and background jobs are disabled, and uploads go to a
temporary folder, so a test run never touches development data.
"""
import os
import re
import shutil
import tempfile
from pathlib import Path

import pytest


def _derive_test_database_url() -> str:
    url = os.environ.get("TEST_DATABASE_URL")
    if not url:
        base = os.environ.get("DATABASE_URL")
        if not base:
            raise RuntimeError("Set TEST_DATABASE_URL or DATABASE_URL to run the tests.")
        url = re.sub(r"/([^/?]+)(\?.*)?$", lambda m: f"/{m.group(1)}_test{m.group(2) or ''}", base)
    name = re.search(r"/([^/?]+)(\?.*)?$", url).group(1)
    if not name.endswith("_test"):
        raise RuntimeError(f"Refusing to run tests against database {name!r}: its name must end in '_test'.")
    return url


TEST_DATABASE_URL = _derive_test_database_url()
_UPLOAD_TMP = tempfile.mkdtemp(prefix="gather-test-uploads-")

# Must be set before anything under ``app`` is imported (settings and the engine read them once).
os.environ["DATABASE_URL"] = TEST_DATABASE_URL
os.environ["REDIS_URL"] = ""
os.environ["DISABLE_BACKGROUND_JOBS"] = "1"
os.environ["ENVIRONMENT"] = "test"
os.environ["JWT_SECRET_KEY"] = "test-only-secret-" + "x" * 40
os.environ["UPLOAD_ROOT"] = _UPLOAD_TMP
os.environ["S3_BUCKET"] = ""
os.environ["S3_PUBLIC_BASE_URL"] = ""

from alembic import command  # noqa: E402
from alembic.config import Config  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import create_engine, text  # noqa: E402
from sqlalchemy.engine import make_url  # noqa: E402

BACKEND_DIR = Path(__file__).resolve().parent.parent


def _ensure_database_exists() -> None:
    url = make_url(TEST_DATABASE_URL)
    admin = create_engine(url.set(database="postgres"), isolation_level="AUTOCOMMIT")
    with admin.connect() as conn:
        exists = conn.scalar(text("SELECT 1 FROM pg_database WHERE datname = :n"), {"n": url.database})
        if not exists:
            conn.execute(text(f'CREATE DATABASE "{url.database}"'))
    admin.dispose()


@pytest.fixture(scope="session", autouse=True)
def database():
    _ensure_database_exists()
    from app.db.session import engine

    with engine.begin() as conn:
        conn.execute(text("DROP SCHEMA public CASCADE; CREATE SCHEMA public"))
    cfg = Config(str(BACKEND_DIR / "alembic.ini"))
    cfg.set_main_option("script_location", str(BACKEND_DIR / "migrations"))
    command.upgrade(cfg, "head")
    yield engine
    engine.dispose()
    shutil.rmtree(_UPLOAD_TMP, ignore_errors=True)


@pytest.fixture(autouse=True)
def clean_state(database):
    """Empty every table and rate-limit window before each test."""
    from app.core.rate_limit import ALL_LIMITERS
    from app.db.base import Base
    import app.models  # noqa: F401

    tables = ", ".join(f'"{t.name}"' for t in Base.metadata.tables.values())
    with database.begin() as conn:
        conn.execute(text(f"TRUNCATE {tables} RESTART IDENTITY CASCADE"))
    for limiter in ALL_LIMITERS:
        limiter.reset()
    yield


@pytest.fixture(scope="session")
def client(database):
    from app.main import app

    with TestClient(app) as c:
        yield c


@pytest.fixture
def make_user(client):
    """Create an account; returns (auth_headers, user_json)."""

    def _make(username: str, password: str = "password123"):
        r = client.post("/api/auth/signup", json={
            "first_name": username.title(), "last_name": "Test", "username": username,
            "email": f"{username}@gathertest.com", "password": password,
        })
        assert r.status_code == 201, r.text
        body = r.json()
        return {"Authorization": f"Bearer {body['access_token']}"}, body["user"]

    return _make


@pytest.fixture
def alice(make_user):
    return make_user("alice")


@pytest.fixture
def bob(make_user):
    return make_user("bob")


@pytest.fixture
def carol(make_user):
    return make_user("carol")


@pytest.fixture
def group(client, alice, bob):
    """A group owned by Alice with Bob as a member."""
    g = client.post("/api/groups", json={"name": "Team"}, headers=alice[0]).json()
    assert client.post(f"/api/groups/join/{g['invite_code']}", headers=bob[0]).json()["status"] == "active"
    return g


def token_of(headers: dict) -> str:
    return headers["Authorization"].removeprefix("Bearer ")

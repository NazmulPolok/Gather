"""Migrations, background maintenance and cache behaviour."""
from datetime import datetime, timedelta, timezone

from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from sqlalchemy import select, update

from app.core.cache import cache
from app.db.base import Base
from app.db.session import SessionLocal
from app.models.message import Message
from app.services.maintenance import purge_expired_messages
import app.models  # noqa: F401


def test_migrations_create_every_model_table(database):
    """The schema here was built by `alembic upgrade head` on an empty database."""
    with database.connect() as conn:
        diffs = compare_metadata(MigrationContext.configure(conn), Base.metadata)
    missing_tables = [d[1].name for d in diffs if isinstance(d, tuple) and d[0] == "add_table"]
    missing_columns = [f"{d[2]}.{d[3].name}" for d in diffs if isinstance(d, tuple) and d[0] == "add_column"]
    assert missing_tables == [] and missing_columns == []


def test_expired_disappearing_messages_are_deleted(client, alice, group):
    gid = group["id"]
    keep = client.post(f"/api/groups/{gid}/messages", json={"body": "keep"}, headers=alice[0]).json()
    gone = client.post(f"/api/groups/{gid}/messages", json={"body": "gone"}, headers=alice[0]).json()
    with SessionLocal() as db:
        db.execute(update(Message).where(Message.id == gone["id"]).values(disappearing_at=datetime.now(timezone.utc) - timedelta(seconds=1)))
        db.commit()
    assert purge_expired_messages() == 1
    with SessionLocal() as db:
        remaining = db.scalars(select(Message.id).where(Message.group_id == gid)).all()
    assert remaining == [keep["id"]]


def test_cache_disabled_without_redis_url():
    # The suite runs with REDIS_URL="" so nothing can leak into a developer's Redis.
    assert cache.get("anything") is None
    assert cache.set("anything", "1") is False
    assert cache.generation("x") == 0
    cache.bump("x")  # must not raise


def test_blocked_list_shows_only_people_i_blocked(client, alice, bob, carol):
    client.post(f"/api/friends/block/{bob[1]['id']}", headers=alice[0])
    mine = client.get("/api/friends/blocked", headers=alice[0]).json()
    assert [u["username"] for u in mine] == ["bob"]
    assert "email" not in mine[0]
    assert client.get("/api/friends/blocked", headers=bob[0]).json() == []  # the blocked person sees nothing
    client.post(f"/api/friends/unblock/{bob[1]['id']}", headers=alice[0])
    assert client.get("/api/friends/blocked", headers=alice[0]).json() == []

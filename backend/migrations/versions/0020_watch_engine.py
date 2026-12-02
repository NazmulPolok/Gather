"""watch_engine

Revision ID: 0020_watch_engine
Revises: 0019_friend_requests
Create Date: 2026-12-02 14:47:00
"""
from alembic import op
import sqlalchemy as sa

revision = "0020_watch_engine"
down_revision = "0019_friend_requests"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "watch_subscriptions",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("community_id", sa.Integer(), sa.ForeignKey("communities.id", ondelete="CASCADE"), nullable=False),
        sa.Column("notification_level", sa.String(length=16), server_default="all", nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("user_id", "community_id", name="uq_watch_subscription_user_comm"),
    )
    op.create_index("ix_watch_subscriptions_user_id", "watch_subscriptions", ["user_id"])
    op.create_index("ix_watch_subscriptions_community_id", "watch_subscriptions", ["community_id"])

    op.create_table(
        "watch_history",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("post_id", sa.Integer(), sa.ForeignKey("posts.id", ondelete="CASCADE"), nullable=False),
        sa.Column("progress", sa.Integer(), server_default="0", nullable=False),
        sa.Column("last_position_seconds", sa.Integer(), server_default="0", nullable=False),
        sa.Column("watched_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("user_id", "post_id", name="uq_watch_history_user_post"),
    )
    op.create_index("ix_watch_history_user_id", "watch_history", ["user_id"])
    op.create_index("ix_watch_history_post_id", "watch_history", ["post_id"])

    op.create_table(
        "watch_later",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("post_id", sa.Integer(), sa.ForeignKey("posts.id", ondelete="CASCADE"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("user_id", "post_id", name="uq_watch_later_user_post"),
    )
    op.create_index("ix_watch_later_user_id", "watch_later", ["user_id"])
    op.create_index("ix_watch_later_post_id", "watch_later", ["post_id"])

    op.create_table(
        "watch_playlists",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_watch_playlists_user_id", "watch_playlists", ["user_id"])

    op.create_table(
        "watch_playlist_items",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("playlist_id", sa.Integer(), sa.ForeignKey("watch_playlists.id", ondelete="CASCADE"), nullable=False),
        sa.Column("post_id", sa.Integer(), sa.ForeignKey("posts.id", ondelete="CASCADE"), nullable=False),
        sa.Column("added_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("playlist_id", "post_id", name="uq_watch_playlist_item"),
    )
    op.create_index("ix_watch_playlist_items_playlist_id", "watch_playlist_items", ["playlist_id"])
    op.create_index("ix_watch_playlist_items_post_id", "watch_playlist_items", ["post_id"])

    op.create_table(
        "watch_super_thanks",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("post_id", sa.Integer(), sa.ForeignKey("posts.id", ondelete="CASCADE"), nullable=False),
        sa.Column("sender_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("amount", sa.Integer(), nullable=False),
        sa.Column("message", sa.String(length=500), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_watch_super_thanks_post_id", "watch_super_thanks", ["post_id"])
    op.create_index("ix_watch_super_thanks_sender_id", "watch_super_thanks", ["sender_id"])


def downgrade() -> None:
    op.drop_table("watch_super_thanks")
    op.drop_table("watch_playlist_items")
    op.drop_table("watch_playlists")
    op.drop_table("watch_later")
    op.drop_table("watch_history")
    op.drop_table("watch_subscriptions")

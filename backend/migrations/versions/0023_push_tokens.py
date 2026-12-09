"""push_tokens

Adds push_tokens (Expo push tokens per account) and user_settings.notification_previews.

Revision ID: 0023_push_tokens
Revises: 0022_user_token_version
Create Date: 2026-12-09 15:00:00
"""
from alembic import op
import sqlalchemy as sa

revision = "0023_push_tokens"
down_revision = "0022_user_token_version"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "push_tokens",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("token", sa.String(255), nullable=False, unique=True),
        sa.Column("platform", sa.String(16), nullable=False),
        sa.Column("device_name", sa.String(128)),
        sa.Column("app_version", sa.String(32)),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("last_seen_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("disabled_at", sa.DateTime(timezone=True)),
    )
    op.create_index("ix_push_tokens_user_active", "push_tokens", ["user_id", "disabled_at"])
    op.add_column(
        "user_settings",
        sa.Column("notification_previews", sa.Boolean(), server_default="true", nullable=False),
    )


def downgrade() -> None:
    op.drop_column("user_settings", "notification_previews")
    op.drop_index("ix_push_tokens_user_active", table_name="push_tokens")
    op.drop_table("push_tokens")

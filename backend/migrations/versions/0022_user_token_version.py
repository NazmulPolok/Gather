"""user_token_version

Adds users.token_version. Every access token carries the version it was issued with; bumping the
column (password reset, "sign out other devices") invalidates all previously issued tokens.

Revision ID: 0022_user_token_version
Revises: 0021_shop_courier_integrations
Create Date: 2026-12-06 12:00:00
"""
from alembic import op
import sqlalchemy as sa

revision = "0022_user_token_version"
down_revision = "0021_shop_courier_integrations"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("users", sa.Column("token_version", sa.Integer(), server_default="0", nullable=False))


def downgrade() -> None:
    op.drop_column("users", "token_version")

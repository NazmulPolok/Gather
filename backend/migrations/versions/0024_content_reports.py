"""content_reports

Adds content_reports: user reports about chat messages, post comments and accounts.

Revision ID: 0024_content_reports
Revises: 0023_push_tokens
Create Date: 2026-12-10 18:00:00
"""
from alembic import op
import sqlalchemy as sa

revision = "0024_content_reports"
down_revision = "0023_push_tokens"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "content_reports",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("reporter_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("target_type", sa.String(16), nullable=False),
        sa.Column("target_id", sa.Integer(), nullable=False),
        sa.Column("target_user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("group_id", sa.Integer(), sa.ForeignKey("groups.id", ondelete="SET NULL")),
        sa.Column("reason", sa.String(32), nullable=False),
        sa.Column("details", sa.String(500)),
        sa.Column("status", sa.String(16), server_default="open", nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("reporter_id", "target_type", "target_id", name="uq_content_reports_once"),
    )
    op.create_index("ix_content_reports_status_created", "content_reports", ["status", "created_at"])


def downgrade() -> None:
    op.drop_index("ix_content_reports_status_created", table_name="content_reports")
    op.drop_table("content_reports")

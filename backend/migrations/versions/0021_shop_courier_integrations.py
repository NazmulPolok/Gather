"""shop_courier_integrations

Revision ID: 0021_shop_courier_integrations
Revises: 0020b_shop_core_tables
Create Date: 2026-12-03 10:58:00
"""
from alembic import op
import sqlalchemy as sa

revision = "0021_shop_courier_integrations"
down_revision = "0020b_shop_core_tables"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("orders", sa.Column("courier_name", sa.String(length=80), nullable=True))
    op.add_column("orders", sa.Column("tracking_id", sa.String(length=100), nullable=True))

    op.create_table(
        "courier_integrations",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("shop_id", sa.Integer(), sa.ForeignKey("shops.id", ondelete="CASCADE"), nullable=False),
        sa.Column("provider_name", sa.String(length=80), nullable=False),
        sa.Column("integration_type", sa.String(length=24), server_default="both", nullable=False),
        sa.Column("api_base_url", sa.String(length=512), nullable=True),
        sa.Column("api_key", sa.String(length=255), nullable=True),
        sa.Column("api_secret", sa.String(length=255), nullable=True),
        sa.Column("webhook_token", sa.String(length=64), nullable=False, unique=True),
        sa.Column("outbound_webhook_url", sa.String(length=512), nullable=True),
        sa.Column("is_active", sa.Boolean(), server_default="true", nullable=False),
        sa.Column("last_synced_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_courier_integrations_shop_id", "courier_integrations", ["shop_id"])
    op.create_index("ix_courier_integrations_webhook_token", "courier_integrations", ["webhook_token"], unique=True)

    op.create_table(
        "order_tracking_events",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("order_id", sa.Integer(), sa.ForeignKey("orders.id", ondelete="CASCADE"), nullable=False),
        sa.Column("courier_name", sa.String(length=80), nullable=False),
        sa.Column("tracking_id", sa.String(length=100), nullable=False),
        sa.Column("status", sa.String(length=64), nullable=False),
        sa.Column("location", sa.String(length=160), nullable=True),
        sa.Column("description", sa.String(length=500), nullable=False),
        sa.Column("source", sa.String(length=24), server_default="webhook", nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_order_tracking_events_order_id", "order_tracking_events", ["order_id"])


def downgrade() -> None:
    op.drop_table("order_tracking_events")
    op.drop_table("courier_integrations")
    op.drop_column("orders", "tracking_id")
    op.drop_column("orders", "courier_name")

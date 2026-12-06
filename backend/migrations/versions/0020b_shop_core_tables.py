"""shop_core_tables

The shop tables (shops, products, orders, order_items) and the columns communities.join_rule and
posts.source were originally created outside Alembic, so `alembic upgrade head` failed on an empty
database at 0021 ("relation orders does not exist").

This revision creates them only when they are missing: databases that already have them (every
existing install) are unaffected, and new databases can now be built purely from migrations.
Existing databases already record a later revision, so Alembic never runs this one on them anyway.

Revision ID: 0020b_shop_core_tables
Revises: 0020_watch_engine
Create Date: 2026-12-06 13:00:00
"""
from alembic import op
import sqlalchemy as sa

revision = "0020b_shop_core_tables"
down_revision = "0020_watch_engine"
branch_labels = None
depends_on = None


def _has_table(name: str) -> bool:
    return sa.inspect(op.get_bind()).has_table(name)


def _has_column(table: str, column: str) -> bool:
    return any(c["name"] == column for c in sa.inspect(op.get_bind()).get_columns(table))


def upgrade() -> None:
    if not _has_column("communities", "join_rule"):
        op.add_column("communities", sa.Column("join_rule", sa.String(length=16), server_default="open", nullable=False))
    if not _has_column("posts", "source"):
        op.add_column("posts", sa.Column("source", sa.String(length=32), server_default="feed", nullable=False))

    if not _has_table("shops"):
        op.create_table(
            "shops",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("owner_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
            sa.Column("name", sa.String(length=100), nullable=False),
            sa.Column("slug", sa.String(length=120), nullable=False),
            sa.Column("tagline", sa.String(length=255), nullable=True),
            sa.Column("category", sa.String(length=64), nullable=False, server_default="Electronics"),
            sa.Column("description", sa.Text(), nullable=True),
            sa.Column("email", sa.String(length=320), nullable=True),
            sa.Column("phone", sa.String(length=50), nullable=True),
            sa.Column("address", sa.String(length=255), nullable=True),
            sa.Column("city", sa.String(length=100), nullable=True),
            sa.Column("logo_url", sa.String(length=512), nullable=True),
            sa.Column("banner_gradient", sa.String(length=255), nullable=True),
            sa.Column("cover_url", sa.String(length=512), nullable=True),
            sa.Column("return_policy", sa.String(length=512), nullable=True),
            sa.Column("rating", sa.Float(), nullable=False, server_default="5.0"),
            sa.Column("reviews_count", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("status", sa.String(length=32), nullable=False, server_default="active"),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        )
        op.create_index("ix_shops_owner_id", "shops", ["owner_id"], unique=True)
        op.create_index("ix_shops_slug", "shops", ["slug"], unique=True)

    if not _has_table("products"):
        op.create_table(
            "products",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("shop_id", sa.Integer(), sa.ForeignKey("shops.id", ondelete="CASCADE"), nullable=True),
            sa.Column("name", sa.String(length=255), nullable=False),
            sa.Column("category", sa.String(length=64), nullable=False),
            sa.Column("price", sa.Float(), nullable=False),
            sa.Column("original_price", sa.Float(), nullable=True),
            sa.Column("rating", sa.Float(), nullable=False, server_default="5.0"),
            sa.Column("reviews_count", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("badge", sa.String(length=64), nullable=True),
            sa.Column("description", sa.Text(), nullable=True),
            sa.Column("image_url", sa.String(length=512), nullable=False),
            sa.Column("in_stock", sa.Boolean(), nullable=False, server_default=sa.true()),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        )
        op.create_index("ix_products_shop_id", "products", ["shop_id"])
        op.create_index("ix_products_name", "products", ["name"])
        op.create_index("ix_products_category", "products", ["category"])

    if not _has_table("orders"):
        # courier_name / tracking_id are added by 0021_shop_courier_integrations.
        op.create_table(
            "orders",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("order_code", sa.String(length=32), nullable=False),
            sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
            sa.Column("total_amount", sa.Float(), nullable=False),
            sa.Column("shipping_name", sa.String(length=100), nullable=False),
            sa.Column("shipping_phone", sa.String(length=50), nullable=False),
            sa.Column("shipping_address", sa.String(length=255), nullable=False),
            sa.Column("shipping_city", sa.String(length=100), nullable=False),
            sa.Column("payment_method", sa.String(length=32), nullable=False, server_default="cod"),
            sa.Column("status", sa.String(length=32), nullable=False, server_default="Processing"),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        )
        op.create_index("ix_orders_order_code", "orders", ["order_code"], unique=True)
        op.create_index("ix_orders_user_id", "orders", ["user_id"])

    if not _has_table("order_items"):
        op.create_table(
            "order_items",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("order_id", sa.Integer(), sa.ForeignKey("orders.id", ondelete="CASCADE"), nullable=False),
            sa.Column("product_id", sa.Integer(), sa.ForeignKey("products.id", ondelete="SET NULL"), nullable=True),
            sa.Column("product_name", sa.String(length=255), nullable=False),
            sa.Column("price", sa.Float(), nullable=False),
            sa.Column("quantity", sa.Integer(), nullable=False, server_default="1"),
            sa.Column("image_url", sa.String(length=512), nullable=True),
        )
        op.create_index("ix_order_items_order_id", "order_items", ["order_id"])


def downgrade() -> None:
    # Intentionally a no-op: on existing installs these tables predate this revision and hold real data.
    pass

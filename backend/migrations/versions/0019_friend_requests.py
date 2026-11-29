"""friend_requests

Revision ID: 0019_friend_requests
Revises: 0018_communication_engine_e2ee
Create Date: 2026-11-29 11:50:00
"""
from alembic import op
import sqlalchemy as sa

revision = '0019_friend_requests'
down_revision = '0018_communication_engine_e2ee'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # 1. Create friendships table
    op.create_table(
        'friendships',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('requester_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
        sa.Column('addressee_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
        sa.Column('status', sa.String(length=24), server_default='pending', nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint('requester_id', 'addressee_id', name='uq_friendship_pair'),
    )
    op.create_index('ix_friendships_requester', 'friendships', ['requester_id'])
    op.create_index('ix_friendships_addressee', 'friendships', ['addressee_id'])
    op.create_index('ix_friendships_status', 'friendships', ['status'])

    # 2. Make group_id nullable in notifications table
    op.alter_column('notifications', 'group_id', nullable=True)

    # 3. Update check constraint on notifications table
    try:
        op.drop_constraint('ck_notifications_type', 'notifications', type_='check')
    except Exception:
        pass

    op.create_check_constraint(
        'ck_notifications_type',
        'notifications',
        "notification_type IN ('join_request', 'message', 'mention', 'friend_request', 'friend_accepted')"
    )


def downgrade() -> None:
    op.drop_table('friendships')
    try:
        op.drop_constraint('ck_notifications_type', 'notifications', type_='check')
        op.create_check_constraint(
            'ck_notifications_type',
            'notifications',
            "notification_type IN ('join_request', 'message', 'mention')"
        )
    except Exception:
        pass
    op.alter_column('notifications', 'group_id', nullable=False)

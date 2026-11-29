"""communication_engine_e2ee

Revision ID: 0018_communication_engine_e2ee
Revises: 0017_social_engine_features
Create Date: 2026-11-29 10:00:00
"""
from alembic import op
import sqlalchemy as sa

revision = '0018_communication_engine_e2ee'
down_revision = '0017_social_engine_features'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # 1. Update groups table
    op.add_column('groups', sa.Column('group_type', sa.String(length=16), server_default='group', nullable=False))
    op.add_column('groups', sa.Column('disappearing_timer', sa.Integer(), server_default='0', nullable=False))
    op.add_column('groups', sa.Column('is_archived_by', sa.Text(), nullable=True))
    op.add_column('groups', sa.Column('is_muted_by', sa.Text(), nullable=True))

    # 2. Update messages table
    # Drop restrictive constraint if exists
    try:
        op.drop_constraint('ck_messages_type_and_content', 'messages', type_='check')
    except Exception:
        pass

    op.add_column('messages', sa.Column('client_msg_id', sa.String(length=64), nullable=True))
    op.add_column('messages', sa.Column('reply_to_id', sa.Integer(), nullable=True))
    op.create_foreign_key('fk_messages_reply_to_id', 'messages', 'messages', ['reply_to_id'], ['id'], ondelete='SET NULL')
    
    op.add_column('messages', sa.Column('is_pinned', sa.Boolean(), server_default='false', nullable=False))
    op.add_column('messages', sa.Column('is_forwarded', sa.Boolean(), server_default='false', nullable=False))
    op.add_column('messages', sa.Column('disappearing_at', sa.DateTime(timezone=True), nullable=True))
    op.add_column('messages', sa.Column('is_e2ee', sa.Boolean(), server_default='true', nullable=False))
    op.add_column('messages', sa.Column('e2ee_ciphertext', sa.Text(), nullable=True))
    op.add_column('messages', sa.Column('e2ee_iv', sa.String(length=64), nullable=True))
    op.add_column('messages', sa.Column('e2ee_key_id', sa.String(length=64), nullable=True))
    op.add_column('messages', sa.Column('file_url', sa.String(length=512), nullable=True))
    op.add_column('messages', sa.Column('file_name', sa.String(length=256), nullable=True))
    op.add_column('messages', sa.Column('file_size', sa.Integer(), nullable=True))
    op.add_column('messages', sa.Column('file_type', sa.String(length=64), nullable=True))
    op.add_column('messages', sa.Column('voice_duration', sa.Integer(), nullable=True))
    op.add_column('messages', sa.Column('location_lat', sa.Float(), nullable=True))
    op.add_column('messages', sa.Column('location_lng', sa.Float(), nullable=True))
    op.add_column('messages', sa.Column('location_name', sa.String(length=256), nullable=True))
    op.add_column('messages', sa.Column('delivery_status', sa.String(length=16), server_default='sent', nullable=False))
    op.add_column('messages', sa.Column('reactions_json', sa.Text(), nullable=True))

    op.create_index('ix_messages_client_msg_id', 'messages', ['client_msg_id'])
    op.create_index('ix_messages_group_created', 'messages', ['group_id', 'created_at'])

    # Add pinned_message_id to groups
    op.add_column('groups', sa.Column('pinned_message_id', sa.Integer(), nullable=True))
    op.create_foreign_key('fk_groups_pinned_message_id', 'groups', 'messages', ['pinned_message_id'], ['id'], ondelete='SET NULL')

    # 3. Create user_e2ee_keys table
    op.create_table(
        'user_e2ee_keys',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
        sa.Column('device_id', sa.String(length=64), nullable=False),
        sa.Column('identity_key', sa.Text(), nullable=False),
        sa.Column('pre_key', sa.Text(), nullable=True),
        sa.Column('key_signature', sa.Text(), nullable=True),
        sa.Column('safety_number', sa.String(length=64), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint('user_id', 'device_id', name='uq_user_device_e2ee'),
    )
    op.create_index('ix_user_e2ee_keys_user_id', 'user_e2ee_keys', ['user_id'])

    # 4. Create call_sessions table (Voice & Video Calls)
    op.create_table(
        'call_sessions',
        sa.Column('id', sa.String(length=64), primary_key=True),
        sa.Column('group_id', sa.Integer(), sa.ForeignKey('groups.id', ondelete='CASCADE'), nullable=False),
        sa.Column('caller_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
        sa.Column('call_type', sa.String(length=16), server_default='audio', nullable=False),
        sa.Column('status', sa.String(length=16), server_default='ringing', nullable=False),
        sa.Column('started_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('ended_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('duration', sa.Integer(), server_default='0', nullable=False),
    )
    op.create_index('ix_call_sessions_group_id', 'call_sessions', ['group_id'])


def downgrade() -> None:
    op.drop_table('call_sessions')
    op.drop_table('user_e2ee_keys')
    op.drop_constraint('fk_groups_pinned_message_id', 'groups', type_='foreignkey')
    op.drop_column('groups', 'pinned_message_id')
    op.drop_column('groups', 'is_muted_by')
    op.drop_column('groups', 'is_archived_by')
    op.drop_column('groups', 'disappearing_timer')
    op.drop_column('groups', 'group_type')
    op.drop_index('ix_messages_group_created', 'messages')
    op.drop_index('ix_messages_client_msg_id', 'messages')
    op.drop_constraint('fk_messages_reply_to_id', 'messages', type_='foreignkey')
    op.drop_column('messages', 'reactions_json')
    op.drop_column('messages', 'delivery_status')
    op.drop_column('messages', 'location_name')
    op.drop_column('messages', 'location_lng')
    op.drop_column('messages', 'location_lat')
    op.drop_column('messages', 'voice_duration')
    op.drop_column('messages', 'file_type')
    op.drop_column('messages', 'file_size')
    op.drop_column('messages', 'file_name')
    op.drop_column('messages', 'file_url')
    op.drop_column('messages', 'e2ee_key_id')
    op.drop_column('messages', 'e2ee_iv')
    op.drop_column('messages', 'e2ee_ciphertext')
    op.drop_column('messages', 'is_e2ee')
    op.drop_column('messages', 'disappearing_at')
    op.drop_column('messages', 'is_forwarded')
    op.drop_column('messages', 'is_pinned')
    op.drop_column('messages', 'reply_to_id')
    op.drop_column('messages', 'client_msg_id')

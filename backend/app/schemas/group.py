from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field, field_validator


class GroupCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    join_policy: Literal["open", "approval"] = "open"
    # Direct chats are only created through POST /api/groups/direct/{peer_id}.
    group_type: Literal["group", "channel", "community"] = "group"

    @field_validator("name")
    @classmethod
    def trim_name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Group name cannot be empty")
        return value


class GroupUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=100)
    join_policy: Literal["open", "approval"] | None = None
    # avatar_url is not editable here: use POST/DELETE /api/groups/{id}/avatar, so a group avatar can
    # never point at someone else's upload.
    disappearing_timer: int | None = Field(default=None, ge=0, le=7 * 24 * 3600)

    @field_validator("name")
    @classmethod
    def trim_optional_name(cls, value: str | None) -> str | None:
        if value is not None:
            value = value.strip()
            if not value:
                raise ValueError("Group name cannot be empty")
        return value


class DirectPeerResponse(BaseModel):
    id: int
    username: str
    first_name: str
    last_name: str
    avatar_url: str | None = None

    model_config = {"from_attributes": True}


class InboxLastMessage(BaseModel):
    id: int
    preview: str
    sender_name: str
    is_own: bool = False
    created_at: datetime


class InboxSummaryItem(BaseModel):
    """Per-conversation inbox extras, kept out of GroupResponse because that list is cached."""

    group_id: int
    unread_count: int = 0
    last_message: InboxLastMessage | None = None


class GroupResponse(BaseModel):
    id: int
    name: str
    invite_code: str
    owner_id: int
    join_policy: Literal["open", "approval"]
    avatar_url: str | None = None
    group_type: Literal["group", "direct", "channel", "community"] = "group"
    disappearing_timer: int = 0
    is_archived: bool = False
    is_muted: bool = False
    pinned_message_id: int | None = None
    direct_peer: DirectPeerResponse | None = None

    model_config = {"from_attributes": True}

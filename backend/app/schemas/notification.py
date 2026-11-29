from datetime import datetime
from typing import Literal

from pydantic import BaseModel
from typing import Literal


class NotificationItem(BaseModel):
    id: int
    group_id: int | None = None
    group_name: str | None = None
    actor_id: int
    actor_name: str
    actor_username: str
    notification_type: Literal["join_request", "message", "mention", "friend_request", "friend_accepted"]
    resolution: Literal["accepted", "declined"] | None = None
    message_id: int | None = None
    read_at: datetime | None = None
    created_at: datetime


class NotificationFeed(BaseModel):
    items: list[NotificationItem]
    unread_count: int


class JoinRequestResponse(BaseModel):
    action: Literal["accept", "decline"]


class FriendRequestItem(BaseModel):
    id: int
    user_id: int
    username: str
    name: str
    avatar_url: str | None = None
    status: str
    created_at: datetime
    direction: Literal["incoming", "outgoing"]


class FriendStatusResponse(BaseModel):
    target_user_id: int
    status: Literal["none", "pending_sent", "pending_received", "friends", "blocked"]
    request_id: int | None = None


class UserSearchResult(BaseModel):
    id: int
    username: str
    first_name: str
    last_name: str
    nickname: str | None = None
    avatar_url: str | None = None
    friend_status: Literal["none", "pending_sent", "pending_received", "friends", "blocked", "self"] = "none"
    request_id: int | None = None


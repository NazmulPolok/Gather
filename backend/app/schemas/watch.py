from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field


class WatchSubscriptionOut(BaseModel):
    community_id: int
    slug: str
    notification_level: Literal["all", "personalized", "none"]


class WatchSubscriptionUpdate(BaseModel):
    notification_level: Literal["all", "personalized", "none"]


class WatchHistoryItemOut(BaseModel):
    post_id: int
    progress: int
    last_position_seconds: int
    watched_at: datetime


class WatchHistoryUpsert(BaseModel):
    progress: int = Field(default=0, ge=0, le=100)
    last_position_seconds: int = Field(default=0, ge=0)


class WatchPlaylistCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)


class WatchPlaylistOut(BaseModel):
    id: int
    name: str
    post_ids: list[int]
    created_at: datetime


class WatchChannelUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=64)
    description: str | None = Field(default=None, max_length=2000)
    category: str | None = Field(default=None, max_length=64)
    privacy_type: Literal["public", "private"] | None = None


class WatchSuperThanksCreate(BaseModel):
    amount: int = Field(..., ge=1, le=1000)
    message: str | None = Field(default=None, max_length=500)


class WatchSuperThanksOut(BaseModel):
    id: int
    post_id: int
    sender_username: str
    sender_name: str
    amount: int
    message: str | None
    created_at: datetime


class WatchTopVideoOut(BaseModel):
    post_id: int
    title: str
    channel_slug: str
    channel_name: str
    views_count: int
    likes_count: int
    comments_count: int


class WatchAnalyticsOut(BaseModel):
    channels_count: int
    total_videos: int
    total_views: int
    total_likes: int
    total_comments: int
    total_subscribers: int
    total_super_thanks: int
    top_videos: list[WatchTopVideoOut]

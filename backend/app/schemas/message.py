from datetime import datetime
from typing import Any, Literal
from pydantic import BaseModel, Field, field_validator


class MessageCreate(BaseModel):
    message_type: str = "text"
    client_msg_id: str | None = None
    reply_to_id: int | None = None
    body: str | None = Field(default=None, max_length=20000)
    image_url: str | None = Field(default=None, max_length=512)
    file_url: str | None = Field(default=None, max_length=512)
    file_name: str | None = Field(default=None, max_length=256)
    file_size: int | None = None
    file_type: str | None = None
    voice_duration: int | None = None
    location_lat: float | None = None
    location_lng: float | None = None
    location_name: str | None = None
    is_anonymous: bool = False
    is_forwarded: bool = False

    # Reserved for future end-to-end encryption. Messages are NOT end-to-end encrypted today,
    # so the server always stores is_e2ee=False regardless of what the client sends.
    is_e2ee: bool = False
    e2ee_ciphertext: str | None = None
    e2ee_iv: str | None = None
    e2ee_key_id: str | None = None


class MessageUpdate(BaseModel):
    body: str = Field(min_length=1, max_length=20000)

    @field_validator("body")
    @classmethod
    def trim_body(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Message body cannot be empty")
        return value


class MessageReactionRequest(BaseModel):
    emoji: str = Field(min_length=1, max_length=16)


class ForwardMessageRequest(BaseModel):
    target_group_ids: list[int]


class SeenUser(BaseModel):
    user_id: int
    name: str
    username: str
    avatar_url: str | None = None
    read_at: datetime | None = None


class ReplySummary(BaseModel):
    id: int
    sender_name: str
    sender_username: str
    body: str | None = None
    message_type: str = "text"
    image_url: str | None = None


class MessageResponse(BaseModel):
    id: int
    group_id: int
    sender_id: int
    sender_name: str
    sender_username: str
    sender_avatar_url: str | None = None
    client_msg_id: str | None = None
    reply_to_id: int | None = None
    reply_to: ReplySummary | None = None
    message_type: str = "text"
    body: str | None = None
    image_url: str | None = None
    file_url: str | None = None
    file_name: str | None = None
    file_size: int | None = None
    file_type: str | None = None
    voice_duration: int | None = None
    location_lat: float | None = None
    location_lng: float | None = None
    location_name: str | None = None
    is_anonymous: bool = False
    is_edited: bool = False
    edited_at: datetime | None = None
    is_pinned: bool = False
    is_forwarded: bool = False
    is_e2ee: bool = False
    e2ee_ciphertext: str | None = None
    e2ee_iv: str | None = None
    e2ee_key_id: str | None = None
    disappearing_at: datetime | None = None
    delivery_status: Literal["pending", "sending", "sent", "delivered", "seen", "failed"] = "sent"
    reactions: dict[str, str] = {}
    created_at: datetime
    status: Literal["sending", "sent", "delivered", "seen"] = "sent"
    seen_by: list[SeenUser] = []


class E2EEKeyRegisterRequest(BaseModel):
    device_id: str = Field(min_length=1, max_length=64)
    identity_key: str
    pre_key: str | None = None
    key_signature: str | None = None
    safety_number: str | None = None


class E2EEKeyResponse(BaseModel):
    user_id: int
    device_id: str
    identity_key: str
    pre_key: str | None = None
    key_signature: str | None = None
    safety_number: str | None = None


class CallInitiateRequest(BaseModel):
    call_type: Literal["audio", "video"] = "audio"


class CallSignalRequest(BaseModel):
    signal_type: Literal["offer", "answer", "ice-candidate", "busy", "decline", "end"]
    payload: dict[str, Any] = {}


class CallSessionResponse(BaseModel):
    id: str
    group_id: int
    caller_id: int
    caller_name: str
    call_type: str
    status: str
    started_at: datetime
    ended_at: datetime | None = None
    duration: int = 0

from datetime import datetime
from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class Message(Base):
    __tablename__ = "messages"

    id: Mapped[int] = mapped_column(primary_key=True)
    group_id: Mapped[int] = mapped_column(ForeignKey("groups.id", ondelete="CASCADE"), nullable=False, index=True)
    sender_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    client_msg_id: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)
    reply_to_id: Mapped[int | None] = mapped_column(ForeignKey("messages.id", ondelete="SET NULL"), nullable=True)
    
    message_type: Mapped[str] = mapped_column(String(16), default="text", nullable=False)
    body: Mapped[str | None] = mapped_column(Text, nullable=True)
    image_url: Mapped[str | None] = mapped_column(String(512), nullable=True)
    file_url: Mapped[str | None] = mapped_column(String(512), nullable=True)
    file_name: Mapped[str | None] = mapped_column(String(256), nullable=True)
    file_size: Mapped[int | None] = mapped_column(Integer, nullable=True)
    file_type: Mapped[str | None] = mapped_column(String(64), nullable=True)
    voice_duration: Mapped[int | None] = mapped_column(Integer, nullable=True)
    
    location_lat: Mapped[float | None] = mapped_column(Float, nullable=True)
    location_lng: Mapped[float | None] = mapped_column(Float, nullable=True)
    location_name: Mapped[str | None] = mapped_column(String(256), nullable=True)

    is_anonymous: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false", nullable=False)
    is_edited: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false", nullable=False)
    edited_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    is_pinned: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false", nullable=False)
    is_forwarded: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false", nullable=False)
    
    # E2EE (End-to-End Encryption) Fields
    is_e2ee: Mapped[bool] = mapped_column(Boolean, default=False, server_default="true", nullable=False)
    e2ee_ciphertext: Mapped[str | None] = mapped_column(Text, nullable=True)
    e2ee_iv: Mapped[str | None] = mapped_column(String(64), nullable=True)
    e2ee_key_id: Mapped[str | None] = mapped_column(String(64), nullable=True)

    # Ephemeral / Disappearing Messages
    disappearing_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    # Delivery & ACK Pipeline ('pending', 'sent', 'delivered', 'seen', 'failed')
    delivery_status: Mapped[str] = mapped_column(String(16), default="sent", server_default="sent", nullable=False)
    
    # Emoji Reactions stored as JSON string: {"user_id": "❤️"}
    reactions_json: Mapped[str | None] = mapped_column(Text, nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    group: Mapped["Group"] = relationship(back_populates="messages", foreign_keys=[group_id])
    sender: Mapped["User"] = relationship(foreign_keys=[sender_id])
    reply_to: Mapped["Message | None"] = relationship(remote_side=[id], foreign_keys=[reply_to_id])

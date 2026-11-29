from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class Group(Base):
    __tablename__ = "groups"
    __table_args__ = (CheckConstraint("join_policy IN ('open', 'approval')", name="ck_groups_join_policy"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    invite_code: Mapped[str] = mapped_column(String(8), unique=True, nullable=False)
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    avatar_url: Mapped[str | None] = mapped_column(String(512), nullable=True)
    join_policy: Mapped[str] = mapped_column(String(16), default="open", nullable=False)
    
    group_type: Mapped[str] = mapped_column(String(16), default="group", server_default="group", nullable=False)
    disappearing_timer: Mapped[int] = mapped_column(Integer, default=0, server_default="0", nullable=False)
    is_archived_by: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_muted_by: Mapped[str | None] = mapped_column(Text, nullable=True)
    pinned_message_id: Mapped[int | None] = mapped_column(ForeignKey("messages.id", ondelete="SET NULL"), nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    memberships: Mapped[list["Membership"]] = relationship(back_populates="group", cascade="all, delete-orphan")
    messages: Mapped[list["Message"]] = relationship(back_populates="group", cascade="all, delete-orphan", foreign_keys="Message.group_id")
    pinned_message: Mapped["Message | None"] = relationship(foreign_keys=[pinned_message_id])

from typing import Literal

from pydantic import BaseModel, Field, field_validator

REPORT_REASONS = ("spam", "harassment", "hate", "sexual", "violence", "scam", "other")


class ReportCreate(BaseModel):
    target_type: Literal["message", "comment", "user"]
    target_id: int = Field(gt=0)
    reason: Literal["spam", "harassment", "hate", "sexual", "violence", "scam", "other"]
    details: str | None = Field(default=None, max_length=500)

    @field_validator("details")
    @classmethod
    def trim_details(cls, value: str | None) -> str | None:
        value = (value or "").strip()
        return value or None


class ReportResponse(BaseModel):
    status: Literal["reported"]
    message: str

import re

from pydantic import BaseModel, Field, field_validator

_EXPO_TOKEN = re.compile(r"^(Exponent|Expo)PushToken\[[A-Za-z0-9_-]{8,200}\]$")


class PushTokenRegister(BaseModel):
    token: str = Field(max_length=255)
    platform: str = Field(pattern="^(ios|android)$")
    device_name: str | None = Field(default=None, max_length=128)
    app_version: str | None = Field(default=None, max_length=32)

    @field_validator("token")
    @classmethod
    def valid_token(cls, value: str) -> str:
        value = value.strip()
        if not _EXPO_TOKEN.match(value):
            raise ValueError("Not a valid Expo push token")
        return value


class PushTokenUnregister(BaseModel):
    token: str = Field(max_length=255)

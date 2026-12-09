from datetime import datetime
from pydantic import BaseModel, EmailStr, Field, field_validator


class SignupRequest(BaseModel):
    first_name: str = Field(min_length=1, max_length=50)
    last_name: str = Field(min_length=1, max_length=50)
    username: str = Field(min_length=3, max_length=24, pattern=r"^[A-Za-z0-9_]+$")
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)

    @field_validator("first_name", "last_name")
    @classmethod
    def trim_names(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Name cannot be empty")
        return value

    @field_validator("username")
    @classmethod
    def normalize_username(cls, value: str) -> str:
        return value.strip().lower()

    @field_validator("password")
    @classmethod
    def reject_whitespace_password(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Password cannot contain only spaces")
        return value


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class ForgotPasswordRequestOTP(BaseModel):
    email: str = Field(min_length=3, max_length=320)

    @field_validator("email")
    @classmethod
    def normalize_identifier(cls, value: str) -> str:
        value = value.strip().lower()
        if not value:
            raise ValueError("Email or username cannot be empty")
        return value


class ForgotPasswordVerifyOTP(BaseModel):
    email: str = Field(min_length=3, max_length=320)
    otp: str = Field(min_length=6, max_length=6)
    new_password: str = Field(min_length=8, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_identifier(cls, value: str) -> str:
        value = value.strip().lower()
        if not value:
            raise ValueError("Email or username cannot be empty")
        return value

    @field_validator("otp")
    @classmethod
    def validate_otp(cls, value: str) -> str:
        value = value.strip()
        if not value.isdigit() or len(value) != 6:
            raise ValueError("OTP must be 6 digits")
        return value

    @field_validator("new_password")
    @classmethod
    def reject_whitespace_password(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Password cannot contain only spaces")
        return value


class ProfileUpdate(BaseModel):
    nickname: str | None = Field(default=None, max_length=64)
    # Only preset avatars ("preset:<name>") or clearing it. Uploaded avatars go through POST /avatar,
    # so users cannot point their avatar at another user's file (which a later upload would delete).
    avatar_url: str | None = Field(default=None, max_length=64, pattern=r"^(preset:[a-z0-9_-]{1,40})?$")


class PublicUserResponse(BaseModel):
    """Another user as seen by the current user. Never includes private fields such as email."""

    id: int
    first_name: str
    last_name: str
    username: str
    avatar_url: str | None = None
    nickname: str | None = None
    created_at: datetime | None = None
    last_seen_at: datetime | None = None
    mutual_friends_count: int = 0
    mutual_friends_sample: list[str] = []
    model_config = {"from_attributes": True}


class UserResponse(BaseModel):
    """The signed-in user's own account, including private fields."""

    id: int
    email: EmailStr
    first_name: str
    last_name: str
    username: str
    avatar_url: str | None = None
    nickname: str | None = None
    created_at: datetime | None = None
    last_seen_at: datetime | None = None
    mutual_friends_count: int = 0
    mutual_friends_sample: list[str] = []
    model_config = {"from_attributes": True}


class UserProfileResponse(BaseModel):
    id: int
    username: str
    first_name: str
    last_name: str
    nickname: str | None = None
    avatar_url: str | None = None
    created_at: datetime
    post_count: int = 0
    total_upvotes: int = 0
    community_count: int = 0


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class DeleteAccountRequest(BaseModel):
    password: str = Field(min_length=1, max_length=128)

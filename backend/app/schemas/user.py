from pydantic import BaseModel, EmailStr, Field, field_validator


class UserBase(BaseModel):
    email: EmailStr
    first_name: str = Field(min_length=1, max_length=80)
    last_name: str = Field(min_length=1, max_length=80)

    @field_validator("email", mode="before")
    @classmethod
    def _normalize_email(cls, v):
        if isinstance(v, str):
            return v.strip().lower()
        return v

    @field_validator("first_name", "last_name", mode="before")
    @classmethod
    def _strip_names(cls, v):
        if isinstance(v, str):
            return v.strip()
        return v


class UserCreate(UserBase):
    password: str


class UserResponse(UserBase):
    id: int
    is_active: bool
    bg_type: str | None = None
    bg_value: str | None = None

    class Config:
        from_attributes = True


_ALLOWED_BG_TYPES = {"preset", "url", "image", "video", None}


class BackgroundUpdate(BaseModel):
    bg_type: str | None = None
    bg_value: str | None = Field(default=None, max_length=2_000_000)

    @field_validator("bg_type")
    @classmethod
    def _validate_bg_type(cls, v):
        if v in _ALLOWED_BG_TYPES:
            return v
        raise ValueError("bg_type inválido")


class Token(BaseModel):
    access_token: str
    token_type: str


class ForgotPasswordRequest(BaseModel):
    email: EmailStr

    @field_validator("email", mode="before")
    @classmethod
    def _normalize_email(cls, v):
        if isinstance(v, str):
            return v.strip().lower()
        return v


class ResetPasswordRequest(BaseModel):
    token: str = Field(min_length=10, max_length=200)
    new_password: str


class MessageResponse(BaseModel):
    message: str

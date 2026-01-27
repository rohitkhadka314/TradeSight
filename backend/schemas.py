"""
Pydantic schemas for request/response validation.
"""

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, EmailStr, Field


class UserBase(BaseModel):
    username: str = Field(..., min_length=3, max_length=50)
    email: EmailStr


class UserCreate(UserBase):
    password: str = Field(..., min_length=6, max_length=128)


class UserOut(BaseModel):
    id: int
    username: str
    email: EmailStr
    created_at: datetime

    class Config:
        from_attributes = True


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class TokenData(BaseModel):
    user_id: Optional[int] = None


class GoogleTokenRequest(BaseModel):
    token: str  # Google ID token from frontend


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class VerifyResetCodeRequest(BaseModel):
    email: EmailStr
    code: str


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    code: str
    new_password: str = Field(..., min_length=6, max_length=128)


class ResetPasswordResponse(BaseModel):
    message: str
    reset_code: str = None  # Only returned in dev/test mode


class HistoricalPoint(BaseModel):
    date: datetime
    close: float


class ForecastPoint(BaseModel):
    date: datetime
    forecast: float


class ForecastResponse(BaseModel):
    historical: list[HistoricalPoint]
    forecast: list[ForecastPoint]
    price_action_features: Optional[dict] = None  # Feature summary when price action is enabled
    forecast_error: Optional[str] = None  # Error message if forecast failed but historical data available




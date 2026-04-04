"""
User model definition using SQLAlchemy ORM.
"""

from datetime import datetime
from sqlalchemy import Column, Integer, String, DateTime

from backend.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(50), nullable=False, unique=True, index=True)
    email = Column(String(255), nullable=False, unique=True, index=True)
    hashed_password = Column(String(255), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    reset_code = Column(String(6), nullable=True)  # 6-digit reset code
    reset_code_expiry = Column(DateTime, nullable=True)  # Expiry time for reset code
    subscription_tier = Column(String(20), nullable=False, default="normal", server_default="normal")  # normal | pro | premium


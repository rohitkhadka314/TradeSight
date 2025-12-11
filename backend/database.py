"""
Database configuration for SQLAlchemy.
Defines engine, session factory, and Base declarative class.
"""

import os
from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker

# Use env var for flexibility; falls back to local SQLite for dev.
DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "sqlite:///./foresight.db",
)

# If using SQLite, we need connect_args; otherwise None.
connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}

# Engine and session configuration.
engine = create_engine(DATABASE_URL, connect_args=connect_args)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Base class for models.
Base = declarative_base()


def get_db():
    """Provide a database session per request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


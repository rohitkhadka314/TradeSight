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
    "sqlite:///./tradesight.db",
)

# If DATABASE_URL is not explicitly set and env var isn't set, use SQLite
if not os.getenv("DATABASE_URL"):
    DATABASE_URL = "sqlite:///./tradesight.db"

# If using SQLite, we need connect_args; otherwise None.
connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}

# Engine and session configuration.
# Try to create engine with the configured database URL
engine = None
try:
    engine = create_engine(DATABASE_URL, connect_args=connect_args, echo=False, pool_pre_ping=True)
    # Test the connection
    with engine.connect() as conn:
        pass
except Exception as e:
    # print(f"Failed to connect to {DATABASE_URL}, falling back to SQLite")
    DATABASE_URL = "sqlite:///./tradesight.db"
    connect_args = {"check_same_thread": False}
    engine = create_engine(DATABASE_URL, connect_args=connect_args, echo=False)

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


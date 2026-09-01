"""
Database configuration for SQLAlchemy.
Defines engine, session factory, and Base declarative class.
Optimized for performance with connection pooling and session management.
"""

import os
import logging
from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import QueuePool, StaticPool

logger = logging.getLogger(__name__)

# Attempt to load credentials from .env and override system env vars
load_dotenv(override=True)

# Use env var for flexibility; falls back to local SQLite for dev.
_PRIMARY_DATABASE_URL = os.getenv("DATABASE_URL", "").strip()
_SQLITE_FALLBACK = "sqlite:///./tradesight.db"

# Determine which database to use
def _get_database_url():
    """Determine database URL with intelligent fallback."""
    if not _PRIMARY_DATABASE_URL:
        print("⚠️ No DATABASE_URL provided. Falling back to SQLite for development.")
        return _SQLITE_FALLBACK
    
    return _PRIMARY_DATABASE_URL

DATABASE_URL = _get_database_url()

def _create_engine():
    """Create database engine with error handling and fallback."""
    # Try to create engine with configured URL
    try:
        if DATABASE_URL.startswith("sqlite"):
            # SQLite: Use StaticPool to avoid threading issues
            connect_args = {"check_same_thread": False}
            engine = create_engine(
                DATABASE_URL,
                connect_args=connect_args,
                poolclass=StaticPool,
                echo=False,
                pool_pre_ping=False,  # Disable pre-ping for SQLite
            )
        else:
            # PostgreSQL/MySQL: Use QueuePool with proper configuration
            connect_args = {}
            engine = create_engine(
                DATABASE_URL,
                connect_args=connect_args,
                poolclass=QueuePool,
                pool_size=5,
                max_overflow=10,
                pool_pre_ping=True,
                pool_recycle=3600,
                echo=False,
            )
        
        # Test connection to ensure it works
        with engine.connect() as conn:
            pass
        
        logger.info(f"✅ Connected to database: {DATABASE_URL}")
        return engine
    
    except Exception as e:
        # If primary database failed, check if it's not SQLite
        if DATABASE_URL != _SQLITE_FALLBACK:
            logger.warning(
                f"⚠️ Failed to connect to {DATABASE_URL}: {type(e).__name__}. "
                f"Falling back to SQLite..."
            )
            try:
                # Fallback to SQLite
                engine = create_engine(
                    _SQLITE_FALLBACK,
                    connect_args={"check_same_thread": False},
                    poolclass=StaticPool,
                    echo=False,
                    pool_pre_ping=False,
                )
                with engine.connect() as conn:
                    pass
                logger.info(f"✅ Connected to fallback database: {_SQLITE_FALLBACK}")
                return engine
            except Exception as fallback_error:
                logger.error(f"❌ Fallback to SQLite also failed: {fallback_error}")
                raise RuntimeError(
                    f"Could not connect to any database. "
                    f"Primary: {DATABASE_URL} ({e}), "
                    f"Fallback: {_SQLITE_FALLBACK} ({fallback_error})"
                ) from fallback_error
        else:
            # SQLite itself failed
            logger.error(f"❌ Failed to connect to SQLite: {e}")
            raise RuntimeError(f"Could not initialize SQLite database: {e}") from e

# Create engine with fallback
engine = _create_engine()

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Base class for models.
Base = declarative_base()


def get_db():
    """
    Provide a database session per request.
    Properly manages session lifecycle with cleanup.
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


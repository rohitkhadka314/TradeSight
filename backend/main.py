"""
FastAPI application entry point.
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.api import auth, forecast, portfolio
from backend.database import Base, engine
from backend import models  # noqa: F401 - ensures models are registered for metadata


def init_db():
    """Initialize database tables. Called on first request or manually."""
    try:
        Base.metadata.create_all(bind=engine)
    except Exception as e:
        print(f"Warning: Could not create database tables: {e}")
        print("Using default SQLite database at ./foresight.db")

app = FastAPI(title="ForeSight API", version="1.0.0")

# Initialize database on startup
@app.on_event("startup")
def startup():
    init_db()

# Basic CORS setup for local development.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    """Simple health check."""
    return {"status": "ok"}


# Mount routers
app.include_router(auth.router)
app.include_router(forecast.router)
app.include_router(portfolio.router)

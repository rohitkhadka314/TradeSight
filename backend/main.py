"""
FastAPI application entry point.
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.api import auth, forecast
from backend.database import Base, engine
from backend import models  # noqa: F401 - ensures models are registered for metadata

# Create DB tables (for simple dev scenarios; prefer migrations in production).
Base.metadata.create_all(bind=engine)

app = FastAPI(title="ForeSight API", version="1.0.0")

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

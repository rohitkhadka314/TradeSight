"""
FastAPI application entry point.
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
import logging

from backend.api import auth, forecast, portfolio, news
from backend.api.broker_network_api import router as broker_network_router
from backend.database import Base, engine
from backend import models  # noqa: F401 - ensures models are registered for metadata

logger = logging.getLogger(__name__)


def init_db():
    """Initialize database tables. Called on first request or manually."""
    try:
        Base.metadata.create_all(bind=engine)
    except Exception as e:
        print(f"Warning: Could not create database tables: {e}")
        print("Using default SQLite database at ./tradesight.db")

app = FastAPI(title="TradeSight API", version="1.0.0")

@app.on_event("startup")
def startup():
    init_db()

# Custom exception handler for validation errors
@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request, exc):
    """Provide detailed validation error information."""
    errors = []
    for error in exc.errors():
        errors.append({
            "field": ".".join(str(loc) for loc in error["loc"]),
            "message": error["msg"],
            "type": error["type"],
        })
    
    logger.error(f"Validation error on {request.url.path}: {errors}")
    
    return JSONResponse(
        status_code=422,
        content={
            "detail": "Request validation failed",
            "errors": errors,
        },
    )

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
app.include_router(news.router)
app.include_router(broker_network_router)

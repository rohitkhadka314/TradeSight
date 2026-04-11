"""
Portfolio Analysis API endpoints.
"""

import os
from typing import Dict, List, Optional

import pandas as pd
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field, field_validator
from sqlalchemy.orm import Session

from backend.api.auth import get_current_user, get_user_with_tier
from backend.database import get_db
from backend.utils.portfolio_engine import analyse_portfolio

router = APIRouter(prefix="/portfolio", tags=["Portfolio"])

DATA_DIR = os.path.join(os.path.dirname(__file__), "..", "data")


# ── Helpers ────────────────────────────────────────────────────────────────


def _load_close(ticker: str) -> Optional[pd.Series]:
    """Load close-price series for a ticker from the data directory."""
    path = os.path.join(DATA_DIR, f"{ticker}.csv")
    if not os.path.exists(path):
        return None
    try:
        df = pd.read_csv(path)
        # Normalise column names
        df.columns = df.columns.str.strip().str.lower()

        # Find date column
        date_col = next(
            (c for c in df.columns if c in ("date", "datetime", "time", "timestamp")), None
        )
        if date_col:
            df[date_col] = pd.to_datetime(df[date_col], errors="coerce")
            df = df.dropna(subset=[date_col]).set_index(date_col).sort_index()
            # Remove duplicate index values (keep first occurrence of each date)
            df = df[~df.index.duplicated(keep='first')]

        if "close" not in df.columns:
            return None

        series = df["close"].astype(float)
        # Ensure the series name is set to ticker for clarity
        series.name = ticker
        return series
    except Exception:
        return None


# ── Request / Response Schemas ────────────────────────────────────────────


class PortfolioRequest(BaseModel):
    tickers: List[str] = Field(..., min_length=2, max_length=10, description="List of ticker symbols (2–10)")
    weights: Optional[Dict[str, float]] = Field(
        None,
        description="Optional custom weights per ticker (will be normalised to sum=1). "
                    "Omit for equal-weight analysis.",
    )
    num_portfolios: int = Field(
        3000,
        ge=500,
        le=10000,
        description="Number of Monte-Carlo portfolios for Efficient Frontier",
    )
    
    @field_validator('tickers')
    @classmethod
    def validate_tickers(cls, v):
        """Validate tickers list."""
        if not v:
            raise ValueError("tickers list cannot be empty")
        if not isinstance(v, list):
            raise ValueError(f"tickers must be a list, got {type(v).__name__}")
        if len(v) < 2:
            raise ValueError("At least 2 tickers are required")
        if len(v) > 10:
            raise ValueError("Maximum 10 tickers allowed")
        # Ensure all elements are strings
        for i, ticker in enumerate(v):
            if not isinstance(ticker, str):
                raise ValueError(f"Ticker at index {i} must be a string, got {type(ticker).__name__}")
            if not ticker.strip():
                raise ValueError(f"Ticker at index {i} cannot be empty")
        return [t.upper().strip() for t in v]


# ── Endpoints ─────────────────────────────────────────────────────────────


@router.post("/analyse")
def analyse(
    req: PortfolioRequest,
    current_user=Depends(get_user_with_tier("pro")),
    db: Session = Depends(get_db),
):
    """
    Run a full Modern Portfolio Theory analysis on the given tickers.
    REQUIRES: Pro subscription tier
    
    Returns Efficient Frontier, optimal portfolios, correlation matrix,
    and Sharpe/Sortino ratios.
    """
    if len(req.tickers) < 2:
        raise HTTPException(status_code=400, detail="At least 2 tickers are required.")

    # Deduplicate and upper-case
    tickers = list(dict.fromkeys(t.upper() for t in req.tickers))

    price_data: Dict[str, pd.Series] = {}
    missing = []
    for t in tickers:
        series = _load_close(t)
        if series is None or series.empty:
            missing.append(t)
        else:
            price_data[t] = series

    if missing:
        raise HTTPException(
            status_code=404,
            detail=f"Data not found for ticker(s): {', '.join(missing)}. "
                   f"Available: {', '.join(_available_tickers())}",
        )

    if len(price_data) < 2:
        raise HTTPException(status_code=400, detail="At least 2 valid tickers with data are required.")

    result = analyse_portfolio(
        price_data,
        weights=req.weights,
        num_portfolios=req.num_portfolios,
    )

    if "error" in result:
        raise HTTPException(status_code=422, detail=result["error"])

    return result


@router.get("/tickers")
def list_tickers(
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return a list of all available tickers for portfolio construction."""
    return {"tickers": _available_tickers()}


def _available_tickers() -> List[str]:
    """Scan DATA_DIR for CSV files and return ticker names."""
    if not os.path.isdir(DATA_DIR):
        return []
    return sorted(
        f[:-4].upper()
        for f in os.listdir(DATA_DIR)
        if f.endswith(".csv")
    )

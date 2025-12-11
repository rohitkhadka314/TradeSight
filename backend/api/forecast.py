"""
Forecast endpoint using TimeGPT and the NEPSE historical dataset.
"""

import os
from functools import lru_cache
from pathlib import Path
from typing import List

import pandas as pd
from fastapi import APIRouter, Depends, HTTPException, Query, status
from nixtla import NixtlaClient
from sqlalchemy.orm import Session
from dotenv import load_dotenv
from backend import schemas
from backend.api.auth import get_current_user
from backend.database import get_db

router = APIRouter(prefix="/forecast", tags=["forecast"])

DATA_PATH = Path(__file__).resolve().parent.parent / "data" / "NEPSE.csv"

load_dotenv()
@lru_cache(maxsize=1)
def load_history() -> pd.DataFrame:
    """Load and preprocess NEPSE historical data."""
    if not DATA_PATH.exists():
        raise FileNotFoundError(f"Dataset not found at {DATA_PATH}")
    df = pd.read_csv(DATA_PATH, parse_dates=["date"])
    # Ensure required columns exist
    if not {"date", "close"}.issubset(df.columns):
        raise ValueError("Dataset missing required columns: date, close")
    df = df[["date", "close"]].dropna().sort_values("date").reset_index(drop=True)
    return df


def get_timegpt_client() -> NixtlaClient:
    # Support both NIXTLA_API (notebook) and NIXTLA_API_KEY
    api_key = os.getenv("NIXTLA_API") or os.getenv("NIXTLA_API_KEY")
    if not api_key:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="TimeGPT API key not configured. Set NIXTLA_API.",
        )
    return NixtlaClient(api_key=api_key)


@router.get("", response_model=schemas.ForecastResponse)
def forecast(
    days: int = Query(7, ge=1, le=30, description="Number of days to forecast"),
    db: Session = Depends(get_db),  # noqa: ARG001 - kept for symmetry/extension
    current_user=Depends(get_current_user),
):
    """
    Generate a forecast for the NEPSE index using TimeGPT.
    Requires authentication.
    """
    try:
        history = load_history()
    except (FileNotFoundError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(exc)
        ) from exc

    # Prepare data for TimeGPT: ensure daily frequency, no gaps, no duplicates
    hist = history.copy()
    hist["date"] = pd.to_datetime(hist["date"]).dt.normalize()
    hist = (
        hist.sort_values("date")
        .drop_duplicates(subset=["date"], keep="first")
        .set_index("date")
    )
    full_range = pd.date_range(hist.index.min(), hist.index.max(), freq="D")
    hist_filled = hist.reindex(full_range).ffill()
    hist_filled.index.name = "ds"
    hist_filled = (
        hist_filled.reset_index()
        .rename(columns={"index": "ds", "close": "y"})
        .astype({"y": "float64"})
    )

    df_nixtla = pd.DataFrame(
        {
            "unique_id": "NEPSE",
            "ds": hist_filled["ds"],
            "y": hist_filled["y"],
        }
    )

    client = get_timegpt_client()

    try:
        fcst = client.forecast(df_nixtla, h=days, freq="D")
    except Exception as exc:  # broad to surface API issues
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Forecast API error: {exc}",
        ) from exc

    historical_points: List[schemas.HistoricalPoint] = [
        schemas.HistoricalPoint(date=row.ds.to_pydatetime(), close=float(row.y))
        for row in df_nixtla.itertuples()
    ]

    forecast_points: List[schemas.ForecastPoint] = []
    if "TimeGPT" in fcst.columns:
        for row in fcst.itertuples():
            forecast_points.append(
                schemas.ForecastPoint(
                    date=row.ds.to_pydatetime(),
                    forecast=float(row.TimeGPT),
                )
            )
    else:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Forecast response missing TimeGPT column.",
        )

    return schemas.ForecastResponse(
        historical=historical_points,
        forecast=forecast_points,
    )


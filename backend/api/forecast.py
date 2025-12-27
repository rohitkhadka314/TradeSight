"""
Forecast endpoint using TimeGPT and the NEPSE historical dataset.
"""

import os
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
from backend.utils.data_cleaner import clean_financial_data, prepare_nixtla_format, validate_cleaned_data, standardize_column_names

router = APIRouter(prefix="/forecast", tags=["forecast"])

DATA_DIR = Path(__file__).resolve().parent.parent / "data"

load_dotenv()

def get_available_tickers() -> List[str]:
    """Get list of available ticker CSV files."""
    if not DATA_DIR.exists():
        return []
    csv_files = sorted([f.stem for f in DATA_DIR.glob("*.csv")])
    return csv_files


def load_history(ticker: str) -> pd.DataFrame:
    """Load and preprocess historical data for a given ticker.
    
    Applies comprehensive data cleaning based on demo.ipynb approach:
    - Handles different column naming conventions (Date vs date, Close vs close)
    - Removes duplicates
    - Fills gaps in daily data
    - Handles null values
    - Validates data quality
    """
    data_path = DATA_DIR / f"{ticker}.csv"
    if not data_path.exists():
        raise FileNotFoundError(f"Dataset not found for ticker {ticker} at {data_path}")
    
    # Load CSV without parsing dates yet (to handle standardization first)
    df = pd.read_csv(data_path)
    
    # Standardize column names (handles Date vs date, Close vs close, etc.)
    try:
        df, date_col, price_col = standardize_column_names(df)
    except ValueError as exc:
        raise ValueError(f"Invalid dataset format for {ticker}: {exc}") from exc
    
    # Now parse the date column
    df[date_col] = pd.to_datetime(df[date_col])
    
    # Clean the financial data using the demo.ipynb approach
    df_cleaned = clean_financial_data(
        df,
        date_column=date_col,
        price_column=price_col
    )
    
    # Select relevant columns and return
    df_cleaned = df_cleaned[["date", "close"]].copy()
    
    return df_cleaned



def get_timegpt_client() -> NixtlaClient:
    # Support both NIXTLA_API (notebook) and NIXTLA_API_KEY
    api_key = os.getenv("NIXTLA_API") or os.getenv("NIXTLA_API_KEY")
    if not api_key:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="TimeGPT API key not configured. Set NIXTLA_API.",
        )
    return NixtlaClient(api_key=api_key)


@router.get("/tickers", tags=["forecast"])
def get_tickers():
    """
    Get list of available tickers.
    """
    tickers = get_available_tickers()
    return {"tickers": tickers}


@router.get("", response_model=schemas.ForecastResponse)
def forecast(
    ticker: str = Query("NEPSE", description="Stock ticker symbol"),
    days: int = Query(7, ge=5, le=30, description="Number of days to forecast (must be between 5 and 30)"),
    db: Session = Depends(get_db),  # noqa: ARG001 - kept for symmetry/extension
    current_user=Depends(get_current_user),
):
    """
    Generate a forecast for a given ticker using TimeGPT.
    Requires authentication.
    """
    available_tickers = get_available_tickers()
    if ticker not in available_tickers:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid ticker '{ticker}'. Available tickers: {', '.join(available_tickers)}",
        )

    try:
        history = load_history(ticker)
    except (FileNotFoundError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(exc)
        ) from exc

    # Prepare data for TimeGPT using cleaned data and Nixtla format
    df_nixtla = prepare_nixtla_format(
        history,
        ticker=ticker,
        date_column="date",
        price_column="close"
    )
    
    # Validate cleaned data quality
    if not validate_cleaned_data(df_nixtla):
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Data validation failed. Check data quality.",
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


"""
Forecast endpoint using TimeGPT and the NEPSE historical dataset.
Falls back to ARIMA when TimeGPT API rate limit (429) is exceeded.
Optimized for async/await and parallel feature engineering.
"""

import os
import logging
from pathlib import Path
from typing import List
import asyncio
from concurrent.futures import ThreadPoolExecutor

import pandas as pd
import requests
from fastapi import APIRouter, Depends, HTTPException, Query, status, File, UploadFile, Form
from sqlalchemy.orm import Session
from dotenv import load_dotenv
from backend import schemas, models
from backend.api.auth import get_current_user, get_user_with_tier
from backend.database import get_db
from backend.utils.data_cleaner import clean_financial_data, prepare_nixtla_format, validate_cleaned_data, standardize_column_names
from backend.utils.upload_handler import save_uploaded_file, load_uploaded_file, delete_uploaded_file, get_user_uploads, get_user_upload_dir
from backend.utils.baseline_models import BaselineModels
from datetime import date as date_type
from sqlalchemy import desc

logger = logging.getLogger(__name__)

# Thread pool for CPU-bound feature engineering operations
_feature_executor = ThreadPoolExecutor(max_workers=4, thread_name_prefix="feature_eng_")

try:
    from nixtla import NixtlaClient
    NIXTLA_AVAILABLE = True
except ImportError:
    NIXTLA_AVAILABLE = False

router = APIRouter(prefix="/forecast", tags=["forecast"])

DATA_DIR = Path(__file__).resolve().parent.parent / "data"

load_dotenv()

# Tickers to exclude from the available list
EXCLUDED_TICKERS = {"NEPSE"}

def get_available_tickers() -> List[str]:
    """Get list of available ticker CSV files, excluding index-level tickers."""
    if not DATA_DIR.exists():
        return []
    csv_files = sorted([
        f.stem for f in DATA_DIR.glob("*.csv")
        if f.stem not in EXCLUDED_TICKERS
    ])
    return csv_files


def load_history(ticker: str, include_ohlcv: bool = False) -> pd.DataFrame:
    """Load and preprocess historical data for a given ticker.
    
    Applies comprehensive data cleaning based on demo.ipynb approach:
    - Handles different column naming conventions (Date vs date, Close vs close)
    - Removes duplicates
    - Fills gaps in daily data
    - Handles null values
    - Validates data quality
    
    Args:
        ticker: Stock ticker symbol
        include_ohlcv: If True, return full OHLCV data. If False, return only date and close.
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
    
    # Return either full OHLCV or just date + close
    if include_ohlcv:
        # Return all available columns
        return df_cleaned
    else:
        # Select only date and close for basic forecasting
        df_cleaned = df_cleaned[["date", "close"]].copy()
        return df_cleaned



def get_timegpt_client() -> "NixtlaClient":  # type: ignore
    if not NIXTLA_AVAILABLE:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="TimeGPT (Nixtla) not installed. Install with: pip install nixtla",
        )
    # Support both NIXTLA_API (notebook) and NIXTLA_API_KEY
    api_key = os.getenv("NIXTLA_API") or os.getenv("NIXTLA_API_KEY")
    if not api_key:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="TimeGPT API key not configured. Set NIXTLA_API.",
        )
    # Reduce retries to 1 to fail fast when rate limited
    return NixtlaClient(api_key=api_key, max_retries=1)


async def _apply_feature_engineering_async(
    engineer, 
    history: pd.DataFrame, 
    features_to_calculate: dict
) -> tuple[pd.DataFrame, dict]:
    """
    Parallelize feature engineering calculations using thread pool.
    Each feature calculation runs in a separate thread to avoid blocking.
    
    Args:
        engineer: FeatureEngineer instance
        history: DataFrame with OHLCV data
        features_to_calculate: Dict of feature_type -> enabled boolean
        
    Returns:
        Tuple of (enhanced_dataframe, feature_summary)
    """
    loop = asyncio.get_event_loop()
    
    # Create a working copy
    history_copy = history.copy()
    tasks = []
    
    # Queue each feature calculation as an async task in thread pool
    if features_to_calculate.get('candlestick_patterns'):
        task = loop.run_in_executor(
            _feature_executor,
            lambda: engineer.calculate_candlestick_patterns(history_copy)
        )
        tasks.append(('candlestick', task))
    
    if features_to_calculate.get('momentum_indicators'):
        task = loop.run_in_executor(
            _feature_executor,
            lambda: engineer.calculate_momentum_indicators(history_copy)
        )
        tasks.append(('momentum', task))
    
    if features_to_calculate.get('volatility_indicators'):
        task = loop.run_in_executor(
            _feature_executor,
            lambda: engineer.calculate_volatility_indicators(history_copy)
        )
        tasks.append(('volatility', task))
    
    if features_to_calculate.get('support_resistance'):
        task = loop.run_in_executor(
            _feature_executor,
            lambda: engineer.calculate_support_resistance_proxies(history_copy)
        )
        tasks.append(('support_resistance', task))
    
    if features_to_calculate.get('volume_indicators'):
        task = loop.run_in_executor(
            _feature_executor,
            lambda: engineer.calculate_volume_indicators(history_copy)
        )
        tasks.append(('volume', task))
    
    # Wait for all tasks to complete in parallel
    if tasks:
        results = await asyncio.gather(*[task for _, task in tasks], return_exceptions=True)
        
        # Merge results back into history
        for (feature_name, _), result in zip(tasks, results):
            if isinstance(result, Exception):
                logger.error(f"Feature engineering error for {feature_name}: {result}")
                continue
            if isinstance(result, pd.DataFrame):
                # Merge new columns
                for col in result.columns:
                    if col not in history_copy.columns:
                        history_copy[col] = result[col]
    
    # Fill NaN values
    history_copy = history_copy.bfill().fillna(0)
    
    # Get feature summary
    feature_summary = engineer.get_feature_summary(history_copy, num_recent=10)
    
    return history_copy, feature_summary


@router.get("/tickers", tags=["forecast"])
def get_tickers():
    """
    Get list of available tickers.
    """
    tickers = get_available_tickers()
    return {"tickers": tickers}


@router.get("/historical/{ticker}", response_model=schemas.ForecastResponse)
def get_historical_data(
    ticker: str,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """
    Get historical data only (no forecast generation or Nixtla API calls).
    Lightweight endpoint for displaying historical trends on page load.
    Requires authentication.
    """
    available_tickers = get_available_tickers()
    if ticker not in available_tickers:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid ticker '{ticker}'. Available tickers: {', '.join(available_tickers)}",
        )

    try:
        # Load historical data only (no OHLCV features needed for plot)
        history = load_history(ticker, include_ohlcv=False)
    except (FileNotFoundError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(exc)
        ) from exc

    # Prepare historical points
    historical_points: List[schemas.HistoricalPoint] = [
        schemas.HistoricalPoint(date=row[0], close=float(row[1]))
        for row in history.itertuples(index=False)
    ]

    # Return only historical data, no forecast or features
    return schemas.ForecastResponse(
        historical=historical_points,
        forecast=[],
        price_action_features=None,
        forecast_error=None,
    )


@router.get("", response_model=schemas.ForecastResponse)
async def forecast(
    ticker: str = Query("NEPSE", description="Stock ticker symbol"),
    days: int = Query(7, ge=5, le=30, description="Number of days to forecast (must be between 5 and 30)"),
    use_price_action: bool = Query(False, description="Enable price action feature engineering"),
    candlestick_patterns: bool = Query(True, description="Include candlestick patterns"),
    momentum_indicators: bool = Query(True, description="Include momentum indicators (RSI, MACD)"),
    volatility_indicators: bool = Query(True, description="Include volatility indicators (ATR, Bollinger Bands)"),
    support_resistance: bool = Query(True, description="Include support/resistance proxies (SMA, Donchian)"),
    volume_indicators: bool = Query(True, description="Include volume indicators"),
    compare_baseline_models: bool = Query(False, description="Compare with baseline models (AR, ARIMA)"),
    db: Session = Depends(get_db),  # noqa: ARG001 - kept for symmetry/extension
    current_user=Depends(get_current_user),
):
    """
    Generate a forecast for a given ticker using TimeGPT.
    ASYNC endpoint with parallelized feature engineering for optimal performance.
    Requires authentication.
    
    When use_price_action is True, calculates and returns technical indicators
    in parallel (candlestick patterns, momentum, volatility, support/resistance, volume).
    Users can selectively enable/disable different feature categories.
    
    When compare_baseline_models is True, also generates forecasts using statistical baseline
    models (AR, ARIMA) to allow comparison with TimeGPT results.
    """
    available_tickers = get_available_tickers()
    if ticker not in available_tickers:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid ticker '{ticker}'. Available tickers: {', '.join(available_tickers)}",
        )

    try:
        # Load full OHLCV data if price action is enabled
        history = load_history(ticker, include_ohlcv=use_price_action)
    except (FileNotFoundError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(exc)
        ) from exc

    # Calculate price action features if enabled - NOW IN PARALLEL
    price_action_summary = None
    selected_features = schemas.PriceActionFeatureSet(
        candlestick_patterns=candlestick_patterns,
        momentum_indicators=momentum_indicators,
        volatility_indicators=volatility_indicators,
        support_resistance=support_resistance,
        volume_indicators=volume_indicators,
    )
    
    if use_price_action:
        try:
            from backend.utils.feature_engineer import FeatureEngineer
            
            engineer = FeatureEngineer()
            
            # Calculate features selectively based on user selection  
            if any([candlestick_patterns, momentum_indicators, volatility_indicators, 
                   support_resistance, volume_indicators]):
                
                features_to_calc = {
                    'candlestick_patterns': candlestick_patterns,
                    'momentum_indicators': momentum_indicators,
                    'volatility_indicators': volatility_indicators,
                    'support_resistance': support_resistance,
                    'volume_indicators': volume_indicators,
                }
                
                # Run feature engineering in parallel using thread pool
                logger.info(f"Starting parallel feature engineering for {ticker}...")
                history, price_action_summary = await _apply_feature_engineering_async(
                    engineer, history, features_to_calc
                )
                logger.info(f"✅ Parallel feature engineering completed for {ticker}")
                
        except ImportError as exc:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="TA-Lib not installed. Price action features require TA-Lib.",
            ) from exc
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Feature engineering error: {exc}",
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

    # Prepare historical points (always available)
    historical_points: List[schemas.HistoricalPoint] = [
        schemas.HistoricalPoint(date=row.ds.to_pydatetime(), close=float(row.y))
        for row in df_nixtla.itertuples()
    ]

    # Try to generate forecast, but don't fail if TimeGPT API is unavailable
    forecast_points: List[schemas.ForecastPoint] = []
    forecast_error = None
    
    try:
        client = get_timegpt_client()
        logger.info(f"Attempting TimeGPT forecast for {ticker}...")
        
        # If price action is enabled, pass additional features as exogenous variables
        if use_price_action and len(history.columns) > 2:
            # Get feature columns (exclude date and close which are in df_nixtla already)
            feature_cols = [col for col in history.columns if col not in ['date', 'close']]
            
            # Add features to nixtla format dataframe
            for col in feature_cols:
                if col in history.columns:
                    df_nixtla[col] = history[col].values
            
            # Pass exogenous features to TimeGPT so they are not ignored
            fcst = client.forecast(df_nixtla, h=days, freq="D", hist_exog_list=feature_cols)
        else:
            fcst = client.forecast(df_nixtla, h=days, freq="D")
        
        logger.info(f"TimeGPT forecast successful for {ticker}")
        
        # Parse forecast results
        if "TimeGPT" in fcst.columns:
            for row in fcst.itertuples():
                forecast_points.append(
                    schemas.ForecastPoint(
                        date=row.ds.to_pydatetime(),
                        forecast=float(row.TimeGPT),
                    )
                )
        else:
            forecast_error = "Forecast response missing TimeGPT column"
            
    except HTTPException:
        # Re-raise HTTP exceptions (like missing API key config)
        raise
    except Exception as exc:
        # Log the full exception for debugging
        logger.error(f"TimeGPT API error for {ticker}: {type(exc).__name__}: {str(exc)}")
        logger.debug(f"Full exception details: {repr(exc)}")
        
        # Check if this is a 429 rate limit error - check multiple formats
        exc_str_full = str(exc)
        exc_str_lower = exc_str_full.lower()
        
        # Multiple checks for rate limiting
        is_rate_limit = (
            "429" in exc_str_full or
            "request limit" in exc_str_lower or
            "rate limit" in exc_str_lower or
            "reached your request limit" in exc_str_lower or
            "You have reached your request limit" in exc_str_full or
            # Also check the exception type name
            "Too" in type(exc).__name__ or  # Common for TooManyRequests
            "Rate" in type(exc).__name__
        )
        
        logger.warning(f"Checking for rate limit: is_rate_limit={is_rate_limit}")
        
        if is_rate_limit:
            # Try ARIMA fallback when TimeGPT hits rate limits
            try:
                logger.critical(f"🚨 RATE LIMIT DETECTED for {ticker}! Activating ARIMA(1,1,1) fallback...")
                
                # Validate that we have data to work with
                if df_nixtla is None or len(df_nixtla) == 0:
                    raise ValueError("No historical data available for ARIMA fallback")
                
                logger.info(f"ARIMA data: shape={df_nixtla.shape}, columns={list(df_nixtla.columns)}")
                
                baseline = BaselineModels()
                
                # Create a pandas Series from the close prices for ARIMA
                price_values = df_nixtla['y'].values
                if len(price_values) < 10:
                    raise ValueError(f"Insufficient data for ARIMA (need ≥10 points, got {len(price_values)})")
                
                price_series = pd.Series(price_values, name='close')
                logger.info(f"Starting ARIMA forecast with {len(price_series)} historical points for {days} days ahead...")
                
                arima_result = baseline.forecast_arima(
                    price_series,
                    steps=days,
                    order=(1, 1, 1)
                )
                
                logger.info(f"ARIMA forecast result: {arima_result}")
                
                if arima_result.get('success'):
                    logger.info(f"✅ ARIMA fallback SUCCESSFUL for {ticker}")
                    # Get future dates for ARIMA forecast
                    last_date = pd.to_datetime(df_nixtla['ds'].iloc[-1])
                    forecast_dates = pd.date_range(
                        start=last_date + pd.Timedelta(days=1),
                        periods=days,
                        freq='D'
                    )
                    
                    arima_forecasts = arima_result.get('forecast', [])
                    logger.info(f"Generated {len(arima_forecasts)} ARIMA forecast points")
                    
                    for i, (date, value) in enumerate(zip(forecast_dates, arima_forecasts)):
                        forecast_points.append(
                            schemas.ForecastPoint(
                                date=date.to_pydatetime(),
                                forecast=float(value),
                            )
                        )
                    forecast_error = f"⚠️ TimeGPT rate limit reached - Using ARIMA(1,1,1) fallback model"
                    logger.critical(f"✅ Successfully generated {len(forecast_points)} forecast points using ARIMA for {ticker}")
                else:
                    error_msg = arima_result.get('error', 'Unknown error')
                    logger.error(f"❌ ARIMA fallback FAILED for {ticker}: {error_msg}")
                    forecast_error = f"❌ TimeGPT rate limit + ARIMA fallback also failed: {error_msg}"
            except Exception as arima_exc:
                # Both TimeGPT and ARIMA failed
                logger.error(f"❌ ARIMA fallback exception for {ticker}: {type(arima_exc).__name__}: {str(arima_exc)}", exc_info=True)
                forecast_error = f"❌ TimeGPT rate limit + ARIMA fallback failed: {str(arima_exc)}"
        else:
            # Not a rate limit error - catch other TimeGPT API errors
            logger.warning(f"TimeGPT API error (not rate limit) for {ticker}: {str(exc)}")
            forecast_error = f"Forecast unavailable: {str(exc)}"

    # Generate baseline model comparison if requested
    baseline_comparison = None
    if compare_baseline_models:
        try:
            baseline = BaselineModels()
            
            # Use just the close prices for baseline comparison
            historical_data = load_history(ticker, include_ohlcv=False)
            
            # Ensure we have enough data
            if len(historical_data) > 10:
                # Run comparison
                comparison_results = baseline.compare_models(
                    historical_data['close'], 
                    steps=days
                )
                
                # Build response object
                baseline_comparison = schemas.BaselineComparisonResponse(
                    ticker=ticker,
                    days=days,
                    stationarity=comparison_results.get('stationarity', {}),
                    models=comparison_results.get('models', {})
                )
        except ImportError:
            # statsmodels not installed, just skip comparison
            pass
        except Exception as exc:
            # Log the error but don't fail the main forecast
            print(f"Baseline comparison error for {ticker}: {exc}")

    return schemas.ForecastResponse(
        historical=historical_points,
        forecast=forecast_points,
        price_action_features=price_action_summary,
        forecast_error=forecast_error,
        selected_features=selected_features if use_price_action else None,
        baseline_comparison=baseline_comparison,
    )


@router.get("/evaluate", response_model=schemas.EvaluationResponse)
def evaluate_forecast(
    ticker: str = Query("NABIL", description="Stock ticker symbol"),
    test_days: int = Query(30, ge=7, le=90, description="Number of most-recent days to use as test set"),
    current_user=Depends(get_user_with_tier("premium")),
):
    """
    Evaluate TimeGPT forecast quality using a temporal train/test split.
    REQUIRES: Premium subscription tier

    - Trains on all data EXCEPT the last `test_days` rows.
    - Generates a forecast for exactly `test_days` steps.
    - Compares forecast against the held-out actuals.
    - Returns MAE, RMSE, MAPE, and per-day detail.
    """
    import math

    available_tickers = get_available_tickers()
    if ticker not in available_tickers:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid ticker '{ticker}'. Available: {', '.join(available_tickers)}",
        )

    try:
        history = load_history(ticker, include_ohlcv=False)
    except (FileNotFoundError, ValueError) as exc:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(exc)) from exc

    if len(history) < test_days + 30:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Not enough data. Need at least {test_days + 30} rows, got {len(history)}.",
        )

    # ── Temporal split ──────────────────────────────────────────────────────
    train_df = history.iloc[:-test_days].copy()
    test_df  = history.iloc[-test_days:].copy()

    # Prepare Nixtla format on train only
    df_nixtla = prepare_nixtla_format(
        train_df, ticker=ticker, date_column="date", price_column="close"
    )

    if not validate_cleaned_data(df_nixtla):
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Train data validation failed.",
        )

    # ── Forecast on held-out horizon ────────────────────────────────────────
    try:
        client = get_timegpt_client()
        fcst = client.forecast(df_nixtla, h=test_days, freq="D")
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Forecast during evaluation failed: {exc}",
        ) from exc

    if "TimeGPT" not in fcst.columns:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Forecast response missing TimeGPT column.",
        )

    forecasted_values = fcst["TimeGPT"].values
    actual_values     = test_df["close"].values

    # Align lengths (in case of calendar-gap differences)
    n = min(len(forecasted_values), len(actual_values))
    forecasted_values = forecasted_values[:n]
    actual_values     = actual_values[:n]

    # ── Metrics ─────────────────────────────────────────────────────────────
    errors      = actual_values - forecasted_values
    abs_errors  = abs(errors)
    sq_errors   = errors ** 2
    mae  = float(abs_errors.mean())
    rmse = float(math.sqrt(sq_errors.mean()))
    # MAPE – protect against zero actuals
    nonzero_mask = actual_values != 0
    mape = float(
        (abs_errors[nonzero_mask] / abs(actual_values[nonzero_mask])).mean() * 100
    ) if nonzero_mask.any() else None

    # ── Per-day detail ───────────────────────────────────────────────────────
    test_dates = test_df["date"].values
    per_day = [
        schemas.EvaluationDayDetail(
            date=str(test_dates[i])[:10],
            actual=float(actual_values[i]),
            predicted=float(forecasted_values[i]),
            error=float(abs_errors[i]),
        )
        for i in range(n)
    ]

    return schemas.EvaluationResponse(
        ticker=ticker,
        train_size=len(train_df),
        test_size=n,
        mae=round(mae, 4),
        rmse=round(rmse, 4),
        mape=round(mape, 4) if mape is not None else None,
        per_day=per_day,
    )


@router.get("/trending")
def get_trending_stocks(
    limit: int = Query(10, ge=1, le=50),
    date: date_type = Query(None, description="Date to fetch trending stocks for (YYYY-MM-DD)"),
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
):
    """
    Get trending stocks.
    If date is provided, returns trending stocks for that date from history.
    If date is not provided or is today, fetches live data from OnlineKhabar NEPSE API
    and saves it to history if not already present.
    """
    target_date = date or date_type.today()
    
    # If request is for a past date, return from DB
    if target_date < date_type.today():
        cached_stocks = db.query(models.TrendingStock).filter(
            models.TrendingStock.date == target_date
        ).order_by(desc(models.TrendingStock.change_percent)).all() # Order by volatility (change %)
        
        if not cached_stocks:
             return {
                'trending': [],
                'total': 0,
                'source': 'Database History',
                'date': target_date.isoformat(),
                'message': 'No trending data available for this date.'
            }
            
        formatted_stocks = [
            {
                'ticker': stock.ticker,
                'ticker_name': stock.ticker_name,
                'price': stock.price,
                'change': stock.change,
                'change_percent': stock.change_percent,
                'volume_ratio': stock.volume_ratio,
            } for stock in cached_stocks
        ]
        
        # Sort by absolute change percent for display
        formatted_stocks.sort(key=lambda x: abs(x['change_percent']), reverse=True)

        return {
            'trending': formatted_stocks[:limit],
            'total': len(formatted_stocks),
            'source': 'Database History',
            'date': target_date.isoformat()
        }

    # If request is for today, fetch live AND merge with DB history
    try:
        # Fetch from OnlineKhabar API
        response = requests.get(
            "https://www.onlinekhabar.com/smtm/home/trending",
            timeout=10
        )
        response.raise_for_status()
        
        data = response.json()
        trending_stocks_api = data.get('response', [])
        
        # Process API data
        for stock in trending_stocks_api:
            try:
                ticker = stock.get('ticker', '')
                if not ticker: continue
                
                # Check if exists for today
                existing_stock = db.query(models.TrendingStock).filter(
                    models.TrendingStock.date == target_date,
                    models.TrendingStock.ticker == ticker
                ).first()
                
                stock_data = {
                    'ticker': ticker,
                    'ticker_name': stock.get('ticker_name', ''),
                    'price': float(stock.get('latest_price', 0)),
                    'change': float(stock.get('points_change', 0)),
                    'change_percent': float(stock.get('percentage_change', 0)),
                    'volume_ratio': float(stock.get('traded_of_mkt_cap', 0)),
                }

                if existing_stock:
                    # Update existing
                    for key, value in stock_data.items():
                        setattr(existing_stock, key, value)
                else:
                    # Insert new
                    new_stock = models.TrendingStock(
                        date=target_date,
                        **stock_data
                    )
                    db.add(new_stock)
                    
            except (ValueError, TypeError):
                continue
        
        try:
            db.commit()
        except Exception as e:
            print(f"Failed to save trending stocks to DB: {e}")
            db.rollback()
        
        # Now fetch ALL data for today from DB (merged result)
        merged_stocks = db.query(models.TrendingStock).filter(
            models.TrendingStock.date == target_date
        ).all()
        
        formatted_stocks = [
            {
                'ticker': stock.ticker,
                'ticker_name': stock.ticker_name,
                'price': stock.price,
                'change': stock.change,
                'change_percent': stock.change_percent,
                'volume_ratio': stock.volume_ratio,
            } for stock in merged_stocks
        ]
        
        # Sort by absolute percentage change (volatility)
        formatted_stocks.sort(key=lambda x: abs(x['change_percent']), reverse=True)
        
        return {
            'trending': formatted_stocks[:limit],
            'total': len(formatted_stocks),
            'source': 'OnlineKhabar NEPSE (Live + Merged History)',
            'date': target_date.isoformat()
        }
        
    except requests.exceptions.RequestException as e:
        # Fallback to DB if API fails
        cached_stocks = db.query(models.TrendingStock).filter(
            models.TrendingStock.date == target_date
        ).all()
        
        if cached_stocks:
             formatted_stocks = [
                {
                    'ticker': stock.ticker,
                    'ticker_name': stock.ticker_name,
                    'price': stock.price,
                    'change': stock.change,
                    'change_percent': stock.change_percent,
                    'volume_ratio': stock.volume_ratio,
                } for stock in cached_stocks
            ]
             formatted_stocks.sort(key=lambda x: abs(x['change_percent']), reverse=True)
             return {
                'trending': formatted_stocks[:limit],
                'total': len(formatted_stocks),
                'source': 'Database History (API Failed)',
                'date': target_date.isoformat(),
                'warning': f"Live fetch failed: {str(e)}"
            }

        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Failed to fetch trending data from API: {str(e)}"
        )
        
    except requests.exceptions.RequestException as e:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Failed to fetch trending data from API: {str(e)}"
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to process trending stocks: {str(e)}"
        )

@router.get("/risk", response_model=schemas.RiskAnalysisResponse)
def get_risk_analysis(
    ticker: str = Query("NEPSE", description="Stock ticker symbol"),
    current_user = Depends(get_current_user),
):
    """
    Get comprehensive risk analysis for a given ticker.
    Calculates volatility metrics, risk category, max drawdown, and Sharpe ratio.
    """
    available_tickers = get_available_tickers()
    if ticker not in available_tickers:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid ticker '{ticker}'. Available tickers: {', '.join(available_tickers)}",
        )
    
    try:
        # Load full OHLCV data for comprehensive risk analysis
        history = load_history(ticker, include_ohlcv=True)
        
        # Calculate technical features (needed for ATR)
        from backend.utils.feature_engineer import FeatureEngineer
        engineer = FeatureEngineer()
        history_with_features = engineer.calculate_all_features(history)
        
        # Calculate risk metrics
        risk_metrics = engineer.calculate_risk_metrics(history_with_features)
        
        if 'error' in risk_metrics:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=risk_metrics['error']
            )
        
        # Add ticker to response
        risk_metrics['ticker'] = ticker
        
        return schemas.RiskAnalysisResponse(**risk_metrics)
        
    except ImportError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="TA-Lib not installed. Risk analysis requires TA-Lib.",
        ) from exc
    except (FileNotFoundError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(exc)
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Risk analysis failed: {str(exc)}"
        ) from exc

@router.post("/backtest", response_model=schemas.BacktestResponse)
def run_backtest(
    request: schemas.BacktestRequest,
    current_user = Depends(get_user_with_tier("premium")),
):
    """
    Run backtest with user-defined technical indicator parameters.
    REQUIRES: Premium subscription tier
    
    Supports SMA, EMA, RSI, MACD, and Bollinger Bands strategies.
    """
    ticker = request.ticker
    available_tickers = get_available_tickers()
    
    if ticker not in available_tickers:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid ticker '{ticker}'. Available tickers: {', '.join(available_tickers)}",
        )
    
    try:
        # Load full OHLCV data for backtesting
        history = load_history(ticker, include_ohlcv=True)
        
        # Prepare strategy parameters
        strategy_params = {
            'initial_capital': request.initial_capital,
            'sma_short': request.sma_short,
            'sma_long': request.sma_long,
            'ema_period': request.ema_period,
            'rsi_period': request.rsi_period,
            'rsi_oversold': request.rsi_oversold,
            'rsi_overbought': request.rsi_overbought,
            'use_sma': request.use_sma,
            'use_rsi': request.use_rsi,
            'use_macd': request.use_macd,
            'use_bb': request.use_bb,
        }
        
        # Run backtest
        from backend.utils.backtester import Backtester
        backtester = Backtester()
        results = backtester.run_backtest(history, strategy_params)
        
        if 'error' in results:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=results['error']
            )
        
        # Add ticker and strategy params to response
        results['ticker'] = ticker
        results['strategy_params'] = strategy_params
        
        return schemas.BacktestResponse(**results)
        
    except ImportError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="TA-Lib not installed. Backtesting requires TA-Lib.",
        ) from exc
    except (FileNotFoundError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(exc)
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Backtesting failed: {str(exc)}"
        ) from exc


@router.post("/quantile", response_model=schemas.QuantileForecastResponse)
async def quantile_forecast(
    request: schemas.QuantileForecastRequest,
    current_user: models.User = Depends(get_user_with_tier("pro"))
):
    """
    Generate quantile regression forecast with prediction intervals.
    REQUIRES: Pro subscription tier
    
    Returns median forecast with 50%, 80%, and 90% confidence bands.
    """
    try:
        ticker = request.ticker
        h = request.h
        levels = request.levels
        
        # Load and prepare data
        df = load_history(ticker)
        if df is None or len(df) < 30:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Insufficient data for {ticker}"
            )
        
        # Prepare data for TimeGPT
        df_nixtla = pd.DataFrame({
            'unique_id': ticker,
            'ds': pd.to_datetime(df['date']),
            'y': df['close']
        })
        
        # Fill gaps
        min_date = df_nixtla['ds'].min()
        max_date = df_nixtla['ds'].max()
        date_range = pd.date_range(start=min_date, end=max_date, freq='D')
        
        df_filled = df_nixtla.set_index('ds').reindex(date_range).reset_index()
        df_filled.columns = ['ds', 'unique_id', 'y']
        df_filled['unique_id'] = ticker
        df_filled['y'] = df_filled['y'].ffill()
        
        # Generate forecast with prediction intervals
        from nixtla import NixtlaClient
        nixtla_client = NixtlaClient(api_key=os.getenv("NIXTLA_API"))
        
        fcst = nixtla_client.forecast(
            df_filled,
            h=h,
            level=levels,
            freq='D'
        )
        
        # Format response
        forecast_points = []
        for _, row in fcst.iterrows():
            point = {
                'ds': row['ds'].strftime('%Y-%m-%d'),
                'median': float(row['TimeGPT'])
            }
            
            # Add confidence intervals if they exist
            if 50 in levels:
                point['lo_50'] = float(row.get('TimeGPT-lo-50', row['TimeGPT']))
                point['hi_50'] = float(row.get('TimeGPT-hi-50', row['TimeGPT']))
            if 80 in levels:
                point['lo_80'] = float(row.get('TimeGPT-lo-80', row['TimeGPT']))
                point['hi_80'] = float(row.get('TimeGPT-hi-80', row['TimeGPT']))
            if 90 in levels:
                point['lo_90'] = float(row.get('TimeGPT-lo-90', row['TimeGPT']))
                point['hi_90'] = float(row.get('TimeGPT-hi-90', row['TimeGPT']))
            
            forecast_points.append(schemas.QuantileForecastPoint(**point))
        
        return schemas.QuantileForecastResponse(
            ticker=ticker,
            forecast=forecast_points,
            levels=levels
        )
        
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(exc)
        ) from exc


# Remove duplicate quantile endpoint (lines 1028-1110 - duplicate definition)
    """
    Generate quantile regression forecast with prediction intervals.
    Returns median forecast with 50%, 80%, and 90% confidence bands.
    """
    try:
        ticker = request.ticker
        h = request.h
        levels = request.levels
        
        # Load and prepare data
        df = load_history(ticker)
        if df is None or len(df) < 30:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Insufficient data for {ticker}"
            )
        
        # Prepare data for TimeGPT
        df_nixtla = pd.DataFrame({
            'unique_id': ticker,
            'ds': pd.to_datetime(df['date']),
            'y': df['close']
        })
        
        # Fill gaps
        min_date = df_nixtla['ds'].min()
        max_date = df_nixtla['ds'].max()
        date_range = pd.date_range(start=min_date, end=max_date, freq='D')
        
        df_filled = df_nixtla.set_index('ds').reindex(date_range).reset_index()
        df_filled.columns = ['ds', 'unique_id', 'y']
        df_filled['unique_id'] = ticker
        df_filled['y'] = df_filled['y'].ffill()
        
        # Generate forecast with prediction intervals
        from nixtla import NixtlaClient
        nixtla_client = NixtlaClient(api_key=os.getenv("NIXTLA_API"))
        
        fcst = nixtla_client.forecast(
            df_filled,
            h=h,
            level=levels,
            freq='D'
        )
        
        # Format response
        forecast_points = []
        for _, row in fcst.iterrows():
            point = {
                'ds': row['ds'].strftime('%Y-%m-%d'),
                'median': float(row['TimeGPT'])
            }
            
            # Add confidence intervals if they exist
            if 50 in levels:
                point['lo_50'] = float(row.get('TimeGPT-lo-50', row['TimeGPT']))
                point['hi_50'] = float(row.get('TimeGPT-hi-50', row['TimeGPT']))
            if 80 in levels:
                point['lo_80'] = float(row.get('TimeGPT-lo-80', row['TimeGPT']))
                point['hi_80'] = float(row.get('TimeGPT-hi-80', row['TimeGPT']))
            if 90 in levels:
                point['lo_90'] = float(row.get('TimeGPT-lo-90', row['TimeGPT']))
                point['hi_90'] = float(row.get('TimeGPT-hi-90', row['TimeGPT']))
            
            forecast_points.append(schemas.QuantileForecastPoint(**point))
        
        return schemas.QuantileForecastResponse(
            ticker=ticker,
            forecast=forecast_points,
            levels=levels
        )
        
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(exc)
        ) from exc


# ============================================================================
# Upload-based Endpoints (User-provided financial data)
# ============================================================================

@router.post("/upload", response_model=schemas.UploadResponse)
async def upload_file(
    file: UploadFile = File(...),
    dataset_name: str = Form(None),
    dataset_description: str = Form(None),
    current_user = Depends(get_current_user),
):
    """
    Upload a CSV file with OHLCV data.
    Validates that the file only contains OHLCV columns (Open, High, Low, Close, Volume, Date).
    Returns file_id which can be used for forecasting, risk analysis, and backtesting.
    """
    try:
        # Read file content
        content = await file.read()
        
        # Save and validate
        success, error_msg, file_id = save_uploaded_file(
            content,
            file.filename,
            current_user.id,
            dataset_name=dataset_name,
            dataset_description=dataset_description
        )
        
        if not success:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=error_msg
            )
        
        # Load and get metadata
        df, load_error = load_uploaded_file(current_user.id, file_id)
        if load_error:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=load_error
            )
        
        # Get valid columns
        df.columns = df.columns.str.lower().str.strip()
        valid_cols = sorted(list(df.columns))
        
        # Get date range
        date_range = {
            "start": df['date'].min().strftime('%Y-%m-%d'),
            "end": df['date'].max().strftime('%Y-%m-%d')
        }
        
        return schemas.UploadResponse(
            file_id=file_id,
            filename=file.filename,
            valid_columns=valid_cols,
            row_count=len(df),
            date_range=date_range,
            dataset_name=dataset_name,
            dataset_description=dataset_description
        )
        
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Upload failed: {str(exc)}"
        ) from exc


@router.get("/uploads", response_model=schemas.UploadListResponse)
def list_uploads(current_user = Depends(get_current_user)):
    """
    List all uploaded files for the current user.
    """
    try:
        file_ids = get_user_uploads(current_user.id)
        uploads = []
        
        for file_id in file_ids:
            df, error = load_uploaded_file(current_user.id, file_id)
            if error:
                continue
            
            # Read metadata
            import json
            meta_path = get_user_upload_dir(current_user.id) / f"{file_id}.json"
            dataset_name = None
            dataset_description = None
            if meta_path.exists():
                with open(meta_path, 'r') as f:
                    meta = json.load(f)
                    dataset_name = meta.get("dataset_name")
                    dataset_description = meta.get("dataset_description")
            
            uploads.append({
                "file_id": file_id,
                "dataset_name": dataset_name,
                "dataset_description": dataset_description,
                "row_count": len(df),
                "date_range": {
                    "start": df['date'].min().strftime('%Y-%m-%d'),
                    "end": df['date'].max().strftime('%Y-%m-%d')
                },
                "columns": sorted(list(df.columns))
            })
        
        return schemas.UploadListResponse(uploads=uploads)
        
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(exc)
        ) from exc


@router.delete("/upload/{file_id}")
def delete_upload(
    file_id: str,
    current_user = Depends(get_current_user)
):
    """
    Delete an uploaded file.
    """
    try:
        success, error_msg = delete_uploaded_file(current_user.id, file_id)
        
        if not success:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=error_msg
            )
        
        return {"message": "File deleted successfully"}
        
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(exc)
        ) from exc


@router.post("/upload-forecast", response_model=schemas.ForecastResponse)
def forecast_uploaded_file(
    request: schemas.UploadForecastRequest,
    current_user = Depends(get_current_user),
):
    """
    Generate forecast for uploaded data.
    Uses TimeGPT with historical data from the uploaded CSV.
    """
    try:
        # Load uploaded file
        history, load_error = load_uploaded_file(current_user.id, request.file_id)
        if load_error:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"File not found: {load_error}"
            )
        
        # Clean the data
        history_clean = clean_financial_data(history)
        
        # Prepare for TimeGPT
        h = request.h
        nixtla_df = prepare_nixtla_format(
            history_clean,
            "uploaded_data",
            "date",
            "close"
        )
        
        # Generate forecast
        try:
            nixtla_client = get_timegpt_client()
            fcst = nixtla_client.forecast(nixtla_df, h=h, freq='D')
        except Exception as forecast_error:
            # Return historical data even if forecast fails
            historical_points = [
                schemas.HistoricalPoint(
                    date=row['date'],
                    close=float(row['close'])
                )
                for _, row in history_clean.iterrows()
            ]
            
            return schemas.ForecastResponse(
                historical=historical_points,
                forecast=[],
                forecast_error=str(forecast_error)
            )
        
        # Format response
        historical_points = [
            schemas.HistoricalPoint(
                date=row['date'],
                close=float(row['close'])
            )
            for _, row in history_clean.iterrows()
        ]
        
        forecast_points = [
            schemas.ForecastPoint(
                date=row['ds'],
                forecast=float(row['TimeGPT'])
            )
            for _, row in fcst.iterrows()
        ]
        
        return schemas.ForecastResponse(
            historical=historical_points,
            forecast=forecast_points
        )
        
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Forecast failed: {str(exc)}"
        ) from exc


@router.post("/upload-risk", response_model=schemas.RiskAnalysisResponse)
def analyze_uploaded_risk(
    request: schemas.UploadRiskRequest,
    current_user = Depends(get_current_user),
):
    """
    Perform risk analysis on uploaded data.
    """
    try:
        # Load uploaded file
        history, load_error = load_uploaded_file(current_user.id, request.file_id)
        if load_error:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"File not found: {load_error}"
            )
        
        # Clean the data
        history_clean = clean_financial_data(history)
        
        # Calculate technical features and risk metrics
        from backend.utils.feature_engineer import FeatureEngineer
        engineer = FeatureEngineer()
        history_with_features = engineer.calculate_all_features(history_clean)
        
        # Calculate risk metrics
        risk_metrics = engineer.calculate_risk_metrics(history_with_features)
        
        if 'error' in risk_metrics:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=risk_metrics['error']
            )
        
        # Add ticker identifier for uploaded data
        risk_metrics['ticker'] = f"uploaded_{request.file_id[:8]}"
        
        return schemas.RiskAnalysisResponse(**risk_metrics)
        
    except HTTPException:
        raise
    except ImportError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="TA-Lib not installed. Risk analysis requires TA-Lib.",
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Risk analysis failed: {str(exc)}"
        ) from exc


@router.post("/upload-backtest", response_model=schemas.BacktestResponse)
def backtest_uploaded_file(
    request: schemas.UploadBacktestRequest,
    current_user = Depends(get_current_user),
):
    """
    Run backtest with custom parameters on uploaded data.
    Supports SMA, EMA, RSI, MACD, and Bollinger Bands strategies.
    """
    try:
        # Load uploaded file
        history, load_error = load_uploaded_file(current_user.id, request.file_id)
        if load_error:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"File not found: {load_error}"
            )
        
        # Clean the data
        history_clean = clean_financial_data(history)
        
        # Prepare strategy parameters
        strategy_params = {
            'initial_capital': request.initial_capital,
            'sma_short': request.sma_short,
            'sma_long': request.sma_long,
            'ema_period': request.ema_period,
            'rsi_period': request.rsi_period,
            'rsi_oversold': request.rsi_oversold,
            'rsi_overbought': request.rsi_overbought,
            'use_sma': request.use_sma,
            'use_rsi': request.use_rsi,
            'use_macd': request.use_macd,
            'use_bb': request.use_bb,
        }
        
        # Run backtest
        from backend.utils.backtester import Backtester
        backtester = Backtester()
        results = backtester.run_backtest(history_clean, strategy_params)
        
        if 'error' in results:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=results['error']
            )
        
        # Add identifier and strategy params to response
        results['ticker'] = f"uploaded_{request.file_id[:8]}"
        results['strategy_params'] = strategy_params
        
        return schemas.BacktestResponse(**results)
        
    except HTTPException:
        raise
    except ImportError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="TA-Lib not installed. Backtesting requires TA-Lib.",
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Backtesting failed: {str(exc)}"
        ) from exc

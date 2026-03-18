"""
Forecast endpoint using TimeGPT and the NEPSE historical dataset.
Falls back to ARIMA when TimeGPT API rate limit (429) is exceeded.
"""

import os
import time
import json
import logging
from pathlib import Path
from typing import List, Optional, Dict, Any

import pandas as pd
import requests
from fastapi import APIRouter, Depends, HTTPException, Query, status
from nixtla import NixtlaClient
from sqlalchemy.orm import Session
from dotenv import load_dotenv
from backend import schemas
from backend.api.auth import get_current_user
from backend.database import get_db
from backend.utils.data_cleaner import clean_financial_data, prepare_nixtla_format, validate_cleaned_data, standardize_column_names
from backend.utils.baseline_models import BaselineModels

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/forecast", tags=["forecast"])

DATA_DIR = Path(__file__).resolve().parent.parent / "data"

load_dotenv()

# ===== CACHING CONFIG =====
CACHE_DIR = Path(__file__).resolve().parent.parent / "cache"
CACHE_TTL = 86400  # 24 hours in seconds
_memory_cache: Dict[str, Dict[str, Any]] = {}  # In-memory cache for fast access

# Ensure cache directory exists
CACHE_DIR.mkdir(parents=True, exist_ok=True)


def _get_cache_key(ticker: str, days: int, use_price_action: bool) -> str:
    """Generate cache key from forecast parameters."""
    return f"{ticker}_{days}_{use_price_action}"


def _get_cached_forecast(cache_key: str) -> Optional[schemas.ForecastResponse]:
    """Retrieve forecast from cache if valid (not expired)."""
    # Check memory cache first
    if cache_key in _memory_cache:
        cache_entry = _memory_cache[cache_key]
        if time.time() - cache_entry["timestamp"] < CACHE_TTL:
            return cache_entry["data"]
        else:
            # Cache expired, remove it
            del _memory_cache[cache_key]
    
    # Check file-based cache
    cache_file = CACHE_DIR / f"{cache_key}.json"
    if cache_file.exists():
        try:
            with open(cache_file, "r") as f:
                cache_entry = json.load(f)
            if time.time() - cache_entry["timestamp"] < CACHE_TTL:
                # Restore from JSON (need to reconstruct datetime objects)
                forecast_data = cache_entry["data"]
                # Cache is valid, load to memory for next request
                _memory_cache[cache_key] = cache_entry
                return schemas.ForecastResponse(**forecast_data)
            else:
                # Cache expired, remove it
                cache_file.unlink()
        except (json.JSONDecodeError, FileNotFoundError, KeyError):
            pass
    return None


def _cache_forecast(cache_key: str, forecast_response: schemas.ForecastResponse) -> None:
    """Cache forecast response with timestamp."""
    cache_entry = {
        "timestamp": time.time(),
        "data": forecast_response.dict()
    }
    
    # Store in memory
    _memory_cache[cache_key] = cache_entry
    
    # Store to file for persistence across server restarts
    cache_file = CACHE_DIR / f"{cache_key}.json"
    try:
        with open(cache_file, "w") as f:
            # Convert datetime objects to ISO format strings for JSON serialization
            data_to_cache = cache_entry.copy()
            data_to_cache["data"] = forecast_response.dict()
            json.dump(data_to_cache, f, default=str)
    except Exception as e:
        print(f"Warning: Could not write cache file: {e}")


def get_available_tickers() -> List[str]:
    """Get list of available ticker CSV files."""
    if not DATA_DIR.exists():
        return []
    csv_files = sorted([f.stem for f in DATA_DIR.glob("*.csv")])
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



def get_timegpt_client() -> NixtlaClient:
    # Support both NIXTLA_API (notebook) and NIXTLA_API_KEY
    api_key = os.getenv("NIXTLA_API") or os.getenv("NIXTLA_API_KEY")
    if not api_key:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="TimeGPT API key not configured. Set NIXTLA_API.",
        )
    # Reduce retries to 1 to fail fast when rate limited
    return NixtlaClient(api_key=api_key, max_retries=1)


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
def forecast(
    ticker: str = Query("NEPSE", description="Stock ticker symbol"),
    days: int = Query(7, ge=5, le=30, description="Number of days to forecast (must be between 5 and 30)"),
    use_price_action: bool = Query(False, description="Enable price action feature engineering"),
    db: Session = Depends(get_db),  # noqa: ARG001 - kept for symmetry/extension
    current_user=Depends(get_current_user),
):
    """
    Generate a forecast for a given ticker using TimeGPT.
    Requires authentication.
    
    When use_price_action is True, calculates and returns technical indicators
    including candlestick patterns, momentum, volatility, and support/resistance proxies.
    
    Results are cached for 24 hours to minimize API usage.
    """
    # Generate cache key and check cache first
    cache_key = _get_cache_key(ticker, days, use_price_action)
    cached_result = _get_cached_forecast(cache_key)
    if cached_result:
        print(f"[CACHE HIT] Returning cached forecast for {ticker}")
        return cached_result
    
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

    # Calculate price action features if enabled
    price_action_summary = None
    if use_price_action:
        try:
            from backend.utils.feature_engineer import FeatureEngineer
            
            engineer = FeatureEngineer()
            history_with_features = engineer.calculate_all_features(history)
            
            # Get feature summary for display
            price_action_summary = engineer.get_feature_summary(history_with_features, num_recent=10)
            
            # Use the enriched data for forecasting
            history = history_with_features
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
    forecast_method = "TimeGPT"
    
    try:
        client = get_timegpt_client()
        
        # If price action is enabled, pass additional features as exogenous variables
        if use_price_action and len(history.columns) > 2:
            # Get feature columns (exclude date and close which are in df_nixtla already)
            feature_cols = [col for col in history.columns if col not in ['date', 'close']]
            
            # Add features to nixtla format dataframe
            for col in feature_cols:
                if col in history.columns:
                    df_nixtla[col] = history[col].values
            
            fcst = client.forecast(df_nixtla, h=days, freq="D")
        else:
            fcst = client.forecast(df_nixtla, h=days, freq="D")
        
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

    response = schemas.ForecastResponse(
        historical=historical_points,
        forecast=forecast_points,
        price_action_features=price_action_summary,
        forecast_error=forecast_error,
    )
    
    # Cache the forecast response
    _cache_forecast(cache_key, response)
    
    return response

@router.get("/trending")
def get_trending_stocks(
    limit: int = Query(10, ge=1, le=50),
    current_user = Depends(get_current_user),
):
    """
    Get trending stocks from OnlineKhabar NEPSE API.
    Returns top stocks from live market data.
    """
    try:
        # Fetch from OnlineKhabar API
        response = requests.get(
            "https://www.onlinekhabar.com/smtm/home/trending",
            timeout=10
        )
        response.raise_for_status()
        
        data = response.json()
        trending_stocks = data.get('response', [])
        
        # Convert to our format and sort by percentage change
        formatted_stocks = []
        for stock in trending_stocks:
            try:
                formatted_stocks.append({
                    'ticker': stock.get('ticker', ''),
                    'ticker_name': stock.get('ticker_name', ''),
                    'price': float(stock.get('latest_price', 0)),
                    'change': float(stock.get('points_change', 0)),
                    'change_percent': float(stock.get('percentage_change', 0)),
                    'volume_ratio': float(stock.get('traded_of_mkt_cap', 0)),
                })
            except (ValueError, TypeError):
                continue
        
        # Sort by absolute percentage change (volatility)
        formatted_stocks.sort(key=lambda x: abs(x['change_percent']), reverse=True)
        
        # Return top N
        return {
            'trending': formatted_stocks[:limit],
            'total': len(formatted_stocks),
            'source': 'OnlineKhabar NEPSE',
        }
        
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
    current_user = Depends(get_current_user),
):
    """
    Run backtest with user-defined technical indicator parameters.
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
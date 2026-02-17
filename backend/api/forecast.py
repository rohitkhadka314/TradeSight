"""
Forecast endpoint using TimeGPT and the NEPSE historical dataset.
"""

import os
from pathlib import Path
from typing import List

import pandas as pd
import requests
from fastapi import APIRouter, Depends, HTTPException, Query, status
from nixtla import NixtlaClient
from sqlalchemy.orm import Session
from dotenv import load_dotenv
from backend import schemas, models
from backend.api.auth import get_current_user
from backend.database import get_db
from backend.utils.data_cleaner import clean_financial_data, prepare_nixtla_format, validate_cleaned_data, standardize_column_names
from datetime import date as date_type
from sqlalchemy import desc

router = APIRouter(prefix="/forecast", tags=["forecast"])

DATA_DIR = Path(__file__).resolve().parent.parent / "data"

load_dotenv()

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
    use_price_action: bool = Query(False, description="Enable price action feature engineering"),
    db: Session = Depends(get_db),  # noqa: ARG001 - kept for symmetry/extension
    current_user=Depends(get_current_user),
):
    """
    Generate a forecast for a given ticker using TimeGPT.
    Requires authentication.
    
    When use_price_action is True, calculates and returns technical indicators
    including candlestick patterns, momentum, volatility, and support/resistance proxies.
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
        # Catch TimeGPT API errors but continue to return historical data
        forecast_error = f"Forecast unavailable: {str(exc)}"
        # Don't raise - allow the response to return with empty forecast

    return schemas.ForecastResponse(
        historical=historical_points,
        forecast=forecast_points,
        price_action_features=price_action_summary,
        forecast_error=forecast_error,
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


@router.post("/quantile", response_model=schemas.QuantileForecastResponse)
async def quantile_forecast(
    request: schemas.QuantileForecastRequest,
    current_user: models.User = Depends(get_current_user)
):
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

@router.post("/quantile", response_model=schemas.QuantileForecastResponse)
async def quantile_forecast(
    request: schemas.QuantileForecastRequest,
    current_user: models.User = Depends(get_current_user)
):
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

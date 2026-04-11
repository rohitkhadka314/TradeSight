"""
Pydantic schemas for request/response validation.
"""

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, EmailStr, Field


class UserBase(BaseModel):
    username: str = Field(..., min_length=3, max_length=50)
    email: EmailStr


class UserCreate(UserBase):
    password: str = Field(..., min_length=6, max_length=128)


class UserOut(BaseModel):
    id: int
    username: str
    email: EmailStr
    created_at: datetime
    subscription_tier: str = "normal"

    class Config:
        from_attributes = True


class UpdateSubscriptionRequest(BaseModel):
    tier: str = Field(..., description="Subscription tier: normal | pro | premium")


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class TokenData(BaseModel):
    user_id: Optional[int] = None


class GoogleTokenRequest(BaseModel):
    token: str  # Google ID token from frontend


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class VerifyResetCodeRequest(BaseModel):
    email: EmailStr
    code: str


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    code: str
    new_password: str = Field(..., min_length=6, max_length=128)


class ResetPasswordResponse(BaseModel):
    message: str
    reset_code: str = None  # Only returned in dev/test mode


class HistoricalPoint(BaseModel):
    date: datetime
    close: float


class ForecastPoint(BaseModel):
    date: datetime
    forecast: float


class PriceActionFeatureSet(BaseModel):
    """Define which price action features to calculate and use."""
    candlestick_patterns: bool = Field(True, description="Candlestick patterns: DOJI, HAMMER, SHOOTINGSTAR, ENGULFING, MORNINGSTAR, EVENINGSTAR")
    momentum_indicators: bool = Field(True, description="Momentum indicators: RSI, MACD")
    volatility_indicators: bool = Field(True, description="Volatility indicators: ATR, Bollinger Bands")
    support_resistance: bool = Field(True, description="Support/Resistance proxies: SMA, Donchian Channels")
    volume_indicators: bool = Field(True, description="Volume indicators: Volume SMA, Relative Volume")


class StationarityResult(BaseModel):
    """Results from stationarity testing (ADF test)."""
    test_name: Optional[str] = None
    adf_statistic: Optional[float] = None
    p_value: Optional[float] = None
    is_stationary: Optional[bool] = None
    critical_values: Optional[dict] = None
    interpretation: Optional[str] = None
    num_observations: Optional[int] = None
    error: Optional[str] = None


class BaselineModelForecast(BaseModel):
    """Single baseline model forecast result."""
    model: str
    order: Optional[tuple] = None
    forecast: list[float]
    confidence_intervals: dict = Field(default={"lower": [], "upper": []})
    success: bool = True
    error: Optional[str] = None
    warning: Optional[str] = None


class BaselineComparisonResponse(BaseModel):
    """Response containing forecasts from multiple baseline models."""
    ticker: str
    days: int
    stationarity: StationarityResult
    models: dict[str, dict]  # Model name -> forecast results


class ForecastResponse(BaseModel):
    historical: list[HistoricalPoint]
    forecast: list[ForecastPoint]
    price_action_features: Optional[dict] = None  # Feature summary when price action is enabled
    forecast_error: Optional[str] = None  # Error message if forecast failed but historical data available
    selected_features: Optional[PriceActionFeatureSet] = None  # Which features were used for this forecast
    baseline_comparison: Optional[BaselineComparisonResponse] = None  # Baseline models comparison when requested


class RiskAnalysisResponse(BaseModel):
    ticker: str
    volatility_score: float
    risk_category: str  # Low, Medium, High
    risk_score: int  # 1, 2, 3
    max_drawdown: float
    sharpe_ratio: float
    atr_percent: Optional[float] = None
    volatility_trend: str  # Increasing, Decreasing
    recent_volatility: float
    mean_daily_return: float


class BacktestRequest(BaseModel):
    ticker: str
    initial_capital: float = Field(10000, ge=100, le=10000000, description="Initial capital for backtesting")
    sma_short: int = Field(20, ge=5, le=100, description="Short SMA period")
    sma_long: int = Field(50, ge=20, le=200, description="Long SMA period")
    ema_period: int = Field(12, ge=5, le=50, description="EMA period")
    rsi_period: int = Field(14, ge=5, le=30, description="RSI period")
    rsi_oversold: int = Field(30, ge=10, le=40, description="RSI oversold threshold")
    rsi_overbought: int = Field(70, ge=60, le=90, description="RSI overbought threshold")
    use_sma: bool = Field(True, description="Use SMA crossover strategy")
    use_rsi: bool = Field(True, description="Use RSI strategy")
    use_macd: bool = Field(False, description="Use MACD strategy")
    use_bb: bool = Field(False, description="Use Bollinger Bands strategy")


class BacktestResponse(BaseModel):
    ticker: str
    total_return: float
    win_rate: float
    num_trades: int
    max_drawdown: float
    avg_profit_per_trade: float
    profitable_trades: int
    losing_trades: int
    equity_curve: list[float]
    final_equity: float
    initial_capital: float
    strategy_params: dict


class QuantileForecastRequest(BaseModel):
    ticker: str
    h: int = Field(7, ge=1, le=30, description="Forecast horizon in days")
    levels: list[int] = Field([50, 80, 90], description="Confidence levels for prediction intervals")


class QuantileForecastPoint(BaseModel):
    ds: str
    median: float
    lo_50: float | None = None
    hi_50: float | None = None
    lo_80: float | None = None
    hi_80: float | None = None
    lo_90: float | None = None
    hi_90: float | None = None


class QuantileForecastResponse(BaseModel):
    ticker: str
    forecast: list[QuantileForecastPoint]
    levels: list[int]


class UploadResponse(BaseModel):
    file_id: str
    filename: str
    valid_columns: list[str]
    row_count: int
    date_range: dict  # {start: date, end: date}
    dataset_name: Optional[str] = None
    dataset_description: Optional[str] = None


class UploadListResponse(BaseModel):
    uploads: list[dict]  # List of {file_id, filename, row_count, date_range}


class UploadForecastRequest(BaseModel):
    file_id: str
    h: int = Field(7, ge=1, le=30, description="Forecast horizon in days")


class UploadRiskRequest(BaseModel):
    file_id: str


class UploadBacktestRequest(BaseModel):
    file_id: str
    initial_capital: float = Field(10000, ge=100, le=10000000, description="Initial capital for backtesting")
    sma_short: int = Field(20, ge=5, le=100, description="Short SMA period")
    sma_long: int = Field(50, ge=20, le=200, description="Long SMA period")
    ema_period: int = Field(12, ge=5, le=50, description="EMA period")
    rsi_period: int = Field(14, ge=5, le=30, description="RSI period")
    rsi_oversold: int = Field(30, ge=10, le=40, description="RSI oversold threshold")
    rsi_overbought: int = Field(70, ge=60, le=90, description="RSI overbought threshold")
    use_sma: bool = Field(True, description="Use SMA crossover strategy")
    use_rsi: bool = Field(True, description="Use RSI strategy")
    use_macd: bool = Field(False, description="Use MACD strategy")
    use_bb: bool = Field(False, description="Use Bollinger Bands strategy")


# ---------------------------------------------------------------------------
# Evaluation metrics (train/test split)
# ---------------------------------------------------------------------------

class EvaluationDayDetail(BaseModel):
    """Per-day comparison between actual and predicted price."""
    date: str
    actual: float
    predicted: float
    error: float  # absolute error


class EvaluationResponse(BaseModel):
    """Response from the /evaluate endpoint."""
    ticker: str
    train_size: int          # number of rows used for training
    test_size: int           # number of rows in the held-out test set
    mae: float               # Mean Absolute Error
    rmse: float              # Root Mean Squared Error
    mape: Optional[float]    # Mean Absolute Percentage Error (None if actuals contain zeros)
    per_day: list[EvaluationDayDetail]

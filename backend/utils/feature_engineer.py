"""
Feature engineering for stock market price action analysis.
Uses TA-Lib to calculate candlestick patterns, technical indicators, and momentum features.
"""

import pandas as pd
import numpy as np

try:
    import talib
except ImportError:
    talib = None


class FeatureEngineer:
    """Calculate price action and technical features for stock data."""
    
    def __init__(self):
        if talib is None:
            raise ImportError(
                "TA-Lib is required for feature engineering. "
                "Install it via: pip install TA-Lib"
            )
    
    def calculate_candlestick_patterns(self, df: pd.DataFrame) -> pd.DataFrame:
        """
        Calculate candlestick pattern indicators.
        
        Args:
            df: DataFrame with columns: open, high, low, close
            
        Returns:
            DataFrame with additional candlestick pattern columns
        """
        df = df.copy()
        
        # Ensure we have OHLC data
        required = ['open', 'high', 'low', 'close']
        if not all(col in df.columns for col in required):
            return df
        
        open_prices = df['open'].values
        high_prices = df['high'].values
        low_prices = df['low'].values
        close_prices = df['close'].values
        
        # Candlestick patterns (return 100 for bullish, -100 for bearish, 0 for neither)
        df['CDLDOJI'] = talib.CDLDOJI(open_prices, high_prices, low_prices, close_prices)
        df['CDLHAMMER'] = talib.CDLHAMMER(open_prices, high_prices, low_prices, close_prices)
        df['CDLSHOOTINGSTAR'] = talib.CDLSHOOTINGSTAR(open_prices, high_prices, low_prices, close_prices)
        df['CDLENGULFING'] = talib.CDLENGULFING(open_prices, high_prices, low_prices, close_prices)
        df['CDLMORNINGSTAR'] = talib.CDLMORNINGSTAR(open_prices, high_prices, low_prices, close_prices)
        df['CDLEVENINGSTAR'] = talib.CDLEVENINGSTAR(open_prices, high_prices, low_prices, close_prices)
        
        return df
    
    def calculate_momentum_indicators(self, df: pd.DataFrame) -> pd.DataFrame:
        """
        Calculate momentum and oscillator indicators.
        
        Args:
            df: DataFrame with columns: close, (optionally high, low)
            
        Returns:
            DataFrame with additional momentum indicator columns
        """
        df = df.copy()
        
        if 'close' not in df.columns:
            return df
        
        close_prices = df['close'].values
        
        # RSI - Relative Strength Index
        df['RSI'] = talib.RSI(close_prices, timeperiod=14)
        
        # MACD - Moving Average Convergence Divergence
        macd, macdsignal, macdhist = talib.MACD(
            close_prices,
            fastperiod=12,
            slowperiod=26,
            signalperiod=9
        )
        df['MACD'] = macd
        df['MACD_signal'] = macdsignal
        df['MACD_hist'] = macdhist
        
        return df
    
    def calculate_volatility_indicators(self, df: pd.DataFrame) -> pd.DataFrame:
        """
        Calculate volatility and range indicators.
        
        Args:
            df: DataFrame with columns: high, low, close
            
        Returns:
            DataFrame with additional volatility indicator columns
        """
        df = df.copy()
        
        required = ['high', 'low', 'close']
        if not all(col in df.columns for col in required):
            return df
        
        high_prices = df['high'].values
        low_prices = df['low'].values
        close_prices = df['close'].values
        
        # ATR - Average True Range
        df['ATR'] = talib.ATR(high_prices, low_prices, close_prices, timeperiod=14)
        
        # Normalize ATR by price
        df['ATR_pct'] = (df['ATR'] / df['close']) * 100
        
        # Bollinger Bands
        upper, middle, lower = talib.BBANDS(
            close_prices,
            timeperiod=20,
            nbdevup=2,
            nbdevdn=2,
            matype=0
        )
        df['BB_upper'] = upper
        df['BB_middle'] = middle
        df['BB_lower'] = lower
        
        # Bollinger Band %B (position within bands)
        df['BB_pctB'] = (df['close'] - lower) / (upper - lower)
        
        return df
    
    def calculate_support_resistance_proxies(self, df: pd.DataFrame) -> pd.DataFrame:
        """
        Calculate support/resistance proxy indicators.
        
        Args:
            df: DataFrame with columns: close, high, low
            
        Returns:
            DataFrame with additional S/R proxy columns
        """
        df = df.copy()
        
        if 'close' not in df.columns:
            return df
        
        close_prices = df['close'].values
        
        # Distance from moving averages (normalized)
        sma_20 = talib.SMA(close_prices, timeperiod=20)
        sma_50 = talib.SMA(close_prices, timeperiod=50)
        
        df['SMA_20'] = sma_20
        df['SMA_50'] = sma_50
        df['dist_SMA_20'] = ((df['close'] - sma_20) / sma_20) * 100
        df['dist_SMA_50'] = ((df['close'] - sma_50) / sma_50) * 100
        
        # Donchian Channel (highest high and lowest low)
        if all(col in df.columns for col in ['high', 'low']):
            high_prices = df['high'].values
            low_prices = df['low'].values
            
            df['Donchian_upper'] = talib.MAX(high_prices, timeperiod=20)
            df['Donchian_lower'] = talib.MIN(low_prices, timeperiod=20)
            df['Donchian_width'] = (
                (df['Donchian_upper'] - df['Donchian_lower']) / df['close']
            ) * 100
        
        return df
    
    def calculate_volume_indicators(self, df: pd.DataFrame) -> pd.DataFrame:
        """
        Calculate volume-based indicators.
        
        Args:
            df: DataFrame with columns: volume, close
            
        Returns:
            DataFrame with additional volume indicator columns
        """
        df = df.copy()
        
        if 'volume' not in df.columns:
            return df
        
        volume = df['volume'].values
        
        # Relative volume (volume compared to its moving average)
        vol_sma = talib.SMA(volume, timeperiod=20)
        df['volume_SMA_20'] = vol_sma
        df['relative_volume'] = df['volume'] / vol_sma
        
        return df
    
    def calculate_all_features(self, df: pd.DataFrame) -> pd.DataFrame:
        """
        Calculate all available price action features.
        
        Args:
            df: DataFrame with OHLCV data
            
        Returns:
            DataFrame with all calculated features
        """
        # Ensure lowercase column names
        df.columns = df.columns.str.lower()
        
        # Calculate all feature groups
        df = self.calculate_candlestick_patterns(df)
        df = self.calculate_momentum_indicators(df)
        df = self.calculate_volatility_indicators(df)
        df = self.calculate_support_resistance_proxies(df)
        df = self.calculate_volume_indicators(df)
        
        # Fill NaN values that result from indicator calculation warmup periods
        # Use forward fill for initial periods, then backward fill any remaining
        df = df.fillna(method='bfill').fillna(0)
        
        return df
    
    def get_feature_summary(self, df: pd.DataFrame, num_recent: int = 10) -> dict:
        """
        Get a summary of the most recent price action features.
        
        Args:
            df: DataFrame with calculated features
            num_recent: Number of recent periods to include
            
        Returns:
            Dictionary with feature values for the most recent periods
        """
        # Define feature columns to include in summary
        feature_cols = [
            'CDLDOJI', 'CDLHAMMER', 'CDLSHOOTINGSTAR', 'CDLENGULFING',
            'CDLMORNINGSTAR', 'CDLEVENINGSTAR',
            'RSI', 'MACD_hist',
            'ATR_pct', 'BB_pctB',
            'dist_SMA_20', 'dist_SMA_50',
            'relative_volume'
        ]
        
        # Filter to only features that exist in the dataframe
        available_features = [col for col in feature_cols if col in df.columns]
        
        if not available_features:
            return {}
        
        # Get the most recent rows
        recent_df = df[available_features].tail(num_recent)
        
        # Convert to dictionary format
        summary = {
            'feature_names': available_features,
            'recent_values': recent_df.to_dict('records'),
            'latest': recent_df.iloc[-1].to_dict() if len(recent_df) > 0 else {}
        }
        
        return summary

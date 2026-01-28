"""
Backtesting engine for technical indicator-based trading strategies.
Supports user-configurable indicators: SMA, EMA, RSI, MACD, Bollinger Bands, ATR.
"""

import pandas as pd
import numpy as np
from typing import Dict, List, Optional

try:
    import talib
except ImportError:
    talib = None


class Backtester:
    """Simple backtesting engine for technical indicator strategies."""
    
    def __init__(self):
        if talib is None:
            raise ImportError(
                "TA-Lib is required for backtesting. "
                "Install it via: pip install TA-Lib"
            )
    
    def run_backtest(
        self,
        df: pd.DataFrame,
        strategy_params: Dict
    ) -> Dict:
        """
        Run backtest with user-defined indicator parameters.
        
        Args:
            df: DataFrame with OHLCV data
            strategy_params: Dictionary with indicator settings:
                - initial_capital: Starting capital (default: 10000)
                - sma_short: Short SMA period (default: 20)
                - sma_long: Long SMA period (default: 50)
                - ema_period: EMA period (default: 12)
                - rsi_period: RSI period (default: 14)
                - rsi_oversold: RSI oversold threshold (default: 30)
                - rsi_overbought: RSI overbought threshold (default: 70)
                - use_sma: Use SMA crossover strategy (default: True)
                - use_rsi: Use RSI strategy (default: True)
                - use_macd: Use MACD strategy (default: False)
                - use_bb: Use Bollinger Bands strategy (default: False)
        
        Returns:
            Dictionary with backtest results
        """
        if 'close' not in df.columns or len(df) < 100:
            return {
                'error': 'Insufficient data for backtesting (minimum 100 days required)',
                'total_return': 0,
                'win_rate': 0,
                'num_trades': 0
            }
        
        df = df.copy()
        
        # Extract parameters with defaults
        initial_capital = strategy_params.get('initial_capital', 10000)
        sma_short = strategy_params.get('sma_short', 20)
        sma_long = strategy_params.get('sma_long', 50)
        ema_period = strategy_params.get('ema_period', 12)
        rsi_period = strategy_params.get('rsi_period', 14)
        rsi_oversold = strategy_params.get('rsi_oversold', 30)
        rsi_overbought = strategy_params.get('rsi_overbought', 70)
        
        use_sma = strategy_params.get('use_sma', True)
        use_rsi = strategy_params.get('use_rsi', True)
        use_macd = strategy_params.get('use_macd', False)
        use_bb = strategy_params.get('use_bb', False)
        
        # Calculate indicators
        close_prices = df['close'].values
        
        # SMA
        if use_sma:
            df['SMA_short'] = talib.SMA(close_prices, timeperiod=sma_short)
            df['SMA_long'] = talib.SMA(close_prices, timeperiod=sma_long)
        
        # EMA
        df['EMA'] = talib.EMA(close_prices, timeperiod=ema_period)
        
        # RSI
        if use_rsi:
            df['RSI'] = talib.RSI(close_prices, timeperiod=rsi_period)
        
        # MACD
        if use_macd:
            macd, signal, hist = talib.MACD(close_prices)
            df['MACD'] = macd
            df['MACD_signal'] = signal
            df['MACD_hist'] = hist
        
        # Bollinger Bands
        if use_bb:
            upper, middle, lower = talib.BBANDS(close_prices, timeperiod=20)
            df['BB_upper'] = upper
            df['BB_middle'] = middle
            df['BB_lower'] = lower
        
        # Generate signals
        df['signal'] = 0  # 0 = hold, 1 = buy, -1 = sell
        
        for i in range(1, len(df)):
            buy_signals = 0
            sell_signals = 0
            
            # SMA Crossover Strategy
            if use_sma and pd.notna(df['SMA_short'].iloc[i]) and pd.notna(df['SMA_long'].iloc[i]):
                if df['SMA_short'].iloc[i-1] <= df['SMA_long'].iloc[i-1] and \
                   df['SMA_short'].iloc[i] > df['SMA_long'].iloc[i]:
                    buy_signals += 1
                elif df['SMA_short'].iloc[i-1] >= df['SMA_long'].iloc[i-1] and \
                     df['SMA_short'].iloc[i] < df['SMA_long'].iloc[i]:
                    sell_signals += 1
            
            # RSI Strategy
            if use_rsi and pd.notna(df['RSI'].iloc[i]):
                if df['RSI'].iloc[i] < rsi_oversold:
                    buy_signals += 1
                elif df['RSI'].iloc[i] > rsi_overbought:
                    sell_signals += 1
            
            # MACD Strategy
            if use_macd and pd.notna(df['MACD_hist'].iloc[i]):
                if df['MACD_hist'].iloc[i-1] <= 0 and df['MACD_hist'].iloc[i] > 0:
                    buy_signals += 1
                elif df['MACD_hist'].iloc[i-1] >= 0 and df['MACD_hist'].iloc[i] < 0:
                    sell_signals += 1
            
            # Bollinger Bands Strategy
            if use_bb and pd.notna(df['BB_lower'].iloc[i]):
                if df['close'].iloc[i] < df['BB_lower'].iloc[i]:
                    buy_signals += 1
                elif df['close'].iloc[i] > df['BB_upper'].iloc[i]:
                    sell_signals += 1
            
            # Determine final signal (majority vote)
            if buy_signals > sell_signals:
                df.loc[df.index[i], 'signal'] = 1
            elif sell_signals > buy_signals:
                df.loc[df.index[i], 'signal'] = -1
        
        # Simulate trades
        trades = []
        position = None  # None = no position, 'long' = holding stock
        entry_price = 0
        
        for i in range(len(df)):
            if df['signal'].iloc[i] == 1 and position is None:
                # Buy signal
                position = 'long'
                entry_price = df['close'].iloc[i]
                trades.append({
                    'type': 'buy',
                    'date': df.index[i] if hasattr(df.index[i], 'strftime') else i,
                    'price': entry_price
                })
            
            elif df['signal'].iloc[i] == -1 and position == 'long':
                # Sell signal
                exit_price = df['close'].iloc[i]
                profit = (exit_price - entry_price) / entry_price * 100
                trades.append({
                    'type': 'sell',
                    'date': df.index[i] if hasattr(df.index[i], 'strftime') else i,
                    'price': exit_price,
                    'profit': profit
                })
                position = None
        
        # Close any open position at the end
        if position == 'long':
            exit_price = df['close'].iloc[-1]
            profit = (exit_price - entry_price) / entry_price * 100
            trades.append({
                'type': 'sell',
                'date': df.index[-1] if hasattr(df.index[-1], 'strftime') else len(df)-1,
                'price': exit_price,
                'profit': profit
            })
        
        # Calculate metrics
        num_trades = len([t for t in trades if t['type'] == 'sell'])
        
        if num_trades == 0:
            return {
                'total_return': 0,
                'win_rate': 0,
                'num_trades': 0,
                'max_drawdown': 0,
                'avg_profit_per_trade': 0,
                'profitable_trades': 0,
                'losing_trades': 0,
                'equity_curve': []
            }
        
        profits = [t['profit'] for t in trades if t['type'] == 'sell']
        total_return = sum(profits)
        profitable_trades = len([p for p in profits if p > 0])
        losing_trades = len([p for p in profits if p <= 0])
        win_rate = (profitable_trades / num_trades * 100) if num_trades > 0 else 0
        avg_profit = total_return / num_trades if num_trades > 0 else 0
        
        # Calculate max drawdown
        equity = initial_capital  # Start with user-specified capital
        equity_curve = [equity]
        peak = equity
        max_dd = 0
        
        for profit in profits:
            equity = equity * (1 + profit / 100)
            equity_curve.append(equity)
            if equity > peak:
                peak = equity
            dd = (peak - equity) / peak * 100
            if dd > max_dd:
                max_dd = dd
        
        return {
            'total_return': round(total_return, 2),
            'win_rate': round(win_rate, 2),
            'num_trades': num_trades,
            'max_drawdown': round(max_dd, 2),
            'avg_profit_per_trade': round(avg_profit, 2),
            'profitable_trades': profitable_trades,
            'losing_trades': losing_trades,
            'equity_curve': [round(e, 2) for e in equity_curve],
            'final_equity': round(equity_curve[-1], 2) if equity_curve else initial_capital,
            'initial_capital': initial_capital
        }

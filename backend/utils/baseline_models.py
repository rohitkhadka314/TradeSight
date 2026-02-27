"""
Baseline statistical forecasting models: AR, ARMA, ARIMA
Uses statsmodels for traditional time series forecasting
"""

import warnings
import pandas as pd
import numpy as np
from typing import Dict, List, Tuple, Optional

try:
    from statsmodels.tsa.statespace.sarimax import SARIMAX
    from statsmodels.tsa.arima.model import ARIMA
    from statsmodels.tsa.ar_model import AutoReg
    from statsmodels.graphics.tsaplots import plot_acf, plot_pacf
    from statsmodels.tsa.stattools import adfuller, kpss
    STATSMODELS_AVAILABLE = True
except ImportError:
    STATSMODELS_AVAILABLE = False


class BaselineModels:
    """Calculate baseline forecasts using statistical models."""
    
    def __init__(self):
        if not STATSMODELS_AVAILABLE:
            raise ImportError(
                "statsmodels is required for baseline models. "
                "Install it via: pip install statsmodels"
            )
        
        # Suppress warnings from statsmodels
        warnings.filterwarnings('ignore', category=UserWarning)
        warnings.filterwarnings('ignore', category=DeprecationWarning)
    
    @staticmethod
    def check_stationarity(series: pd.Series, name: str = "Series") -> Dict:
        """
        Check if a time series is stationary using Augmented Dickey-Fuller test.
        
        Args:
            series: Time series data
            name: Name for reporting
            
        Returns:
            Dictionary with ADF test results
        """
        if len(series) < 4:
            return {
                'error': 'Insufficient data for stationarity test (need at least 4 observations)',
                'is_stationary': None
            }
        
        try:
            # Augmented Dickey-Fuller test
            result = adfuller(series.dropna(), autolag='AIC')
            
            adf_statistic = result[0]
            p_value = result[1]
            critical_values = result[4]
            
            # Series is stationary if p-value < 0.05
            is_stationary = p_value < 0.05
            
            return {
                'test_name': 'Augmented Dickey-Fuller (ADF)',
                'adf_statistic': round(adf_statistic, 6),
                'p_value': round(p_value, 6),
                'is_stationary': is_stationary,
                'critical_values': {
                    '1%': round(critical_values['1%'], 4),
                    '5%': round(critical_values['5%'], 4),
                    '10%': round(critical_values['10%'], 4)
                },
                'interpretation': 'Series is stationary' if is_stationary else 'Series is non-stationary (needs differencing)',
                'num_observations': len(series)
            }
        except Exception as e:
            return {
                'error': f'Stationarity test failed: {str(e)}',
                'is_stationary': None
            }
    
    @staticmethod
    def difference_series(series: pd.Series, order: int = 1) -> pd.Series:
        """
        Difference a time series to make it stationary.
        
        Args:
            series: Original time series
            order: Differencing order (1 = first difference, 2 = second difference, etc.)
            
        Returns:
            Differenced series
        """
        diff_series = series.copy()
        for _ in range(order):
            diff_series = diff_series.diff().dropna()
        return diff_series
    
    def fit_ar(self, series: pd.Series, lags: int = 14) -> Dict:
        """
        Fit Autoregressive (AR) model.
        
        AR model: y(t) = c + φ1*y(t-1) + φ2*y(t-2) + ... + φp*y(t-p) + ε(t)
        Uses past values to predict future values
        
        Args:
            series: Time series data (must be stationary)
            lags: Number of lag terms to use
            
        Returns:
            Fitted model and statistics
        """
        if len(series) < lags + 5:
            lags = max(1, len(series) // 2)
        
        try:
            model = AutoReg(series, lags=lags, old_names=False)
            results = model.fit()
            
            return {
                'model_type': 'AR',
                'lags': lags,
                'aic': round(results.aic, 2),
                'bic': round(results.bic, 2),
                'r_squared': round(results.rsquared, 4),
                'adjr_squared': round(results.adjrsquared, 4),
                'rmse': round(np.sqrt(results.mse), 4),
                'success': True,
                'fit_object': results
            }
        except Exception as e:
            return {
                'model_type': 'AR',
                'error': str(e),
                'success': False,
                'fit_object': None
            }
    
    def fit_arima(self, series: pd.Series, order: Tuple[int, int, int] = (1, 1, 1)) -> Dict:
        """
        Fit ARIMA (Autoregressive Integrated Moving Average) model.
        
        ARIMA(p, d, q):
        - p: Autoregressive order (AR terms)
        - d: Differencing order (I = Integrated)
        - q: Moving Average order (MA terms)
        
        The model automatically differences the series d times to achieve stationarity.
        
        Args:
            series: Time series data (can be non-stationary)
            order: ARIMA order (p, d, q)
            
        Returns:
            Fitted model and statistics
        """
        try:
            model = ARIMA(series, order=order)
            results = model.fit()
            
            return {
                'model_type': 'ARIMA',
                'order': order,
                'aic': round(results.aic, 2),
                'bic': round(results.bic, 2),
                'rmse': round(np.sqrt(results.mse), 4),
                'success': True,
                'fit_object': results
            }
        except Exception as e:
            return {
                'model_type': 'ARIMA',
                'order': order,
                'error': str(e),
                'success': False,
                'fit_object': None
            }
    
    def auto_arima_order(self, series: pd.Series, max_p: int = 3, max_q: int = 3) -> Tuple[int, int, int]:
        """
        Find optimal ARIMA order using grid search on AIC.
        
        Args:
            series: Time series data
            max_p: Maximum AR order to test
            max_q: Maximum MA order to test
            
        Returns:
            Optimal (p, d, q) order
        """
        best_aic = np.inf
        best_order = (1, 1, 1)
        
        # Test d=0 and d=1 only (d=2 rarely needed)
        for d in [0, 1]:
            for p in range(0, max_p + 1):
                for q in range(0, max_q + 1):
                    try:
                        model = ARIMA(series, order=(p, d, q))
                        results = model.fit()
                        if results.aic < best_aic:
                            best_aic = results.aic
                            best_order = (p, d, q)
                    except:
                        continue
        
        return best_order
    
    def forecast_ar(self, series: pd.Series, steps: int, lags: int = 14) -> Dict:
        """
        Generate AR forecast.
        
        Args:
            series: Time series data (must be stationary)
            steps: Number of steps to forecast
            lags: Number of lag terms
            
        Returns:
            Forecast values and confidence intervals
        """
        try:
            fit_result = self.fit_ar(series, lags=lags)
            
            if not fit_result['success']:
                return {
                    'model': 'AR',
                    'error': fit_result.get('error', 'Unknown error'),
                    'forecast': [],
                    'confidence_intervals': {'lower': [], 'upper': []}
                }
            
            model_fit = fit_result['fit_object']
            forecast = model_fit.get_forecast(steps=steps)
            forecast_values = forecast.predicted_mean.values
            conf_int = forecast.conf_int(alpha=0.05).values
            
            return {
                'model': 'AR',
                'lags': lags,
                'forecast': forecast_values.tolist(),
                'confidence_intervals': {
                    'lower': conf_int[:, 0].tolist(),
                    'upper': conf_int[:, 1].tolist()
                },
                'success': True
            }
        except Exception as e:
            return {
                'model': 'AR',
                'error': str(e),
                'forecast': [],
                'confidence_intervals': {'lower': [], 'upper': []},
                'success': False
            }
    
    def forecast_arima(self, series: pd.Series, steps: int, order: Tuple[int, int, int] = (1, 1, 1)) -> Dict:
        """
        Generate ARIMA forecast.
        
        Args:
            series: Time series data
            steps: Number of steps to forecast
            order: ARIMA order (p, d, q)
            
        Returns:
            Forecast values and confidence intervals
        """
        try:
            fit_result = self.fit_arima(series, order=order)
            
            if not fit_result['success']:
                return {
                    'model': 'ARIMA',
                    'order': order,
                    'error': fit_result.get('error', 'Unknown error'),
                    'forecast': [],
                    'confidence_intervals': {'lower': [], 'upper': []}
                }
            
            model_fit = fit_result['fit_object']
            forecast = model_fit.get_forecast(steps=steps)
            forecast_values = forecast.predicted_mean.values
            conf_int = forecast.conf_int(alpha=0.05).values
            
            return {
                'model': 'ARIMA',
                'order': order,
                'forecast': forecast_values.tolist(),
                'confidence_intervals': {
                    'lower': conf_int[:, 0].tolist(),
                    'upper': conf_int[:, 1].tolist()
                },
                'success': True
            }
        except Exception as e:
            return {
                'model': 'ARIMA',
                'order': order,
                'error': str(e),
                'forecast': [],
                'confidence_intervals': {'lower': [], 'upper': []},
                'success': False
            }
    
    def compare_models(self, series: pd.Series, steps: int) -> Dict:
        """
        Compare multiple baseline models on the same series.
        
        Args:
            series: Time series data
            steps: Number of steps to forecast
            
        Returns:
            Dictionary with all model forecasts and statistics
        """
        # Check stationarity
        stationarity = self.check_stationarity(series)
        
        results = {
            'stationarity': stationarity,
            'models': {}
        }
        
        # AR Model (only if stationary)
        if stationarity.get('is_stationary'):
            ar_result = self.forecast_ar(series, steps=steps, lags=14)
            results['models']['AR(14)'] = ar_result
        else:
            results['models']['AR(14)'] = {
                'model': 'AR',
                'warning': 'Series is non-stationary. Consider using ARIMA instead.'
            }
        
        # ARIMA Models with different orders
        # Try auto-detected order
        best_order = self.auto_arima_order(series, max_p=2, max_q=2)
        arima_result = self.forecast_arima(series, steps=steps, order=best_order)
        results['models'][f'ARIMA{best_order}'] = arima_result
        
        # Also try simple ARIMA(1,1,1)
        if best_order != (1, 1, 1):
            simple_arima = self.forecast_arima(series, steps=steps, order=(1, 1, 1))
            results['models']['ARIMA(1,1,1)'] = simple_arima
        
        return results
    
    def calculate_forecast_metrics(self, actual: np.ndarray, predicted: np.ndarray) -> Dict:
        """
        Calculate accuracy metrics for forecast comparison.
        
        Args:
            actual: Actual values
            predicted: Predicted values
            
        Returns:
            Dictionary with various accuracy metrics
        """
        actual = np.array(actual)
        predicted = np.array(predicted)
        
        # Ensure same length
        min_len = min(len(actual), len(predicted))
        actual = actual[-min_len:]
        predicted = predicted[-min_len:]
        
        # Mean Absolute Error
        mae = np.mean(np.abs(actual - predicted))
        
        # Root Mean Squared Error
        rmse = np.sqrt(np.mean((actual - predicted) ** 2))
        
        # Mean Absolute Percentage Error
        mape = np.mean(np.abs((actual - predicted) / np.abs(actual))) * 100
        
        # Mean Percentage Error
        mpe = np.mean((actual - predicted) / np.abs(actual)) * 100
        
        return {
            'mae': round(mae, 4),
            'rmse': round(rmse, 4),
            'mape': round(mape, 2),
            'mpe': round(mpe, 2)
        }

"""
Portfolio Analysis Engine.
Implements Modern Portfolio Theory (MPT) including:
- Efficient Frontier (Mean-Variance Optimization)
- Sharpe & Sortino Ratio calculation
- Correlation matrix computation
- Portfolio-level return / risk aggregation
"""

import numpy as np
import pandas as pd
from typing import Dict, List, Optional, Tuple


# ── Helper ─────────────────────────────────────────────────────────────────


def _daily_returns(df: pd.DataFrame) -> pd.Series:
    """Percentage daily returns from a close-price Series/DataFrame."""
    return df.pct_change().dropna()


# ── Core computations ────────────────────────────────────────────────────────


def compute_portfolio_stats(
    weights: np.ndarray,
    mean_returns: np.ndarray,
    cov_matrix: np.ndarray,
    trading_days: int = 252,
    risk_free_rate: float = 0.0,
) -> Tuple[float, float, float]:
    """
    Compute annualised return, volatility, and Sharpe ratio for given weights.

    Returns:
        (portfolio_return, portfolio_volatility, sharpe_ratio)
    """
    port_return = float(np.dot(weights, mean_returns) * trading_days)
    port_vol = float(np.sqrt(np.dot(weights, np.dot(cov_matrix * trading_days, weights))))
    sharpe = (port_return - risk_free_rate) / port_vol if port_vol > 0 else 0.0
    return port_return, port_vol, sharpe


def compute_sortino_ratio(
    weights: np.ndarray,
    daily_returns_df: pd.DataFrame,
    trading_days: int = 252,
    risk_free_rate: float = 0.0,
) -> float:
    """
    Compute the Sortino ratio: uses downside deviation instead of total std.
    """
    portfolio_daily = daily_returns_df.values @ weights
    port_return = float(portfolio_daily.mean() * trading_days)
    downside = portfolio_daily[portfolio_daily < 0]
    downside_std = float(np.std(downside)) * np.sqrt(trading_days) if len(downside) > 0 else 1e-9
    return (port_return - risk_free_rate) / downside_std


def build_efficient_frontier(
    mean_returns: np.ndarray,
    cov_matrix: np.ndarray,
    num_portfolios: int = 3000,
    trading_days: int = 252,
    risk_free_rate: float = 0.0,
) -> List[Dict]:
    """
    Monte-Carlo simulation of random portfolios to approximate the Efficient Frontier.

    Returns a list of portfolio dicts with keys:
        weights, returns, volatility, sharpe
    """
    n_assets = len(mean_returns)
    results = []

    rng = np.random.default_rng(seed=42)

    for _ in range(num_portfolios):
        raw = rng.random(n_assets)
        w = raw / raw.sum()  # normalise to sum=1

        ret, vol, sharpe = compute_portfolio_stats(
            w, mean_returns, cov_matrix, trading_days, risk_free_rate
        )
        results.append({
            "weights": w.tolist(),
            "returns": round(ret * 100, 4),       # as %
            "volatility": round(vol * 100, 4),     # as %
            "sharpe": round(sharpe, 4),
        })

    return results


def find_optimal_portfolios(
    portfolios: List[Dict],
) -> Tuple[Dict, Dict]:
    """
    Among all simulated portfolios, find:
      - Max-Sharpe (tangency) portfolio
      - Min-Volatility portfolio

    Returns: (max_sharpe_portfolio, min_vol_portfolio)
    """
    max_sharpe = max(portfolios, key=lambda p: p["sharpe"])
    min_vol = min(portfolios, key=lambda p: p["volatility"])
    return max_sharpe, min_vol


# ── High-level API ────────────────────────────────────────────────────────────


def analyse_portfolio(
    price_data: Dict[str, pd.Series],
    weights: Optional[Dict[str, float]] = None,
    num_portfolios: int = 3000,
    risk_free_rate: float = 0.0,
) -> Dict:
    """
    Full portfolio analysis given a dict of {ticker: close_price_series}.

    Args:
        price_data:  {ticker -> pd.Series of close prices (DatetimeIndex)}
        weights:     Optional {ticker -> weight}.  If None, equal weighting is used.
        num_portfolios: Number of random portfolios for Efficient Frontier.
        risk_free_rate: Annual risk-free rate (default 0 for emerging markets).

    Returns:
        Large dict with all computed results.
    """
    tickers = list(price_data.keys())
    n = len(tickers)

    if n < 2:
        return {"error": "Portfolio analysis requires at least 2 stocks."}

    # ── Align on common date index ───────────────────────────────────────────
    # Create DataFrame more carefully to handle alignment issues
    try:
        # Use concat instead of DataFrame constructor for better handling
        price_df = pd.concat(price_data, axis=1)
        # Ensure no duplicate index labels
        price_df = price_df[~price_df.index.duplicated(keep='first')]
        # Drop rows with any NaN values (missing data)
        price_df = price_df.dropna()
    except Exception as e:
        return {"error": f"Failed to align price data: {str(e)}"}

    if len(price_df) < 60:
        return {"error": "Insufficient overlapping data (need ≥60 days)."}

    # ── Daily returns ────────────────────────────────────────────────────────
    ret_df = _daily_returns(price_df)

    mean_returns = ret_df.mean().values
    cov_matrix = ret_df.cov().values

    # ── Correlation matrix ───────────────────────────────────────────────────
    corr_matrix = ret_df.corr()
    correlation_data = {
        "tickers": tickers,
        "matrix": corr_matrix.round(4).values.tolist(),
    }

    # ── Supplied-weight portfolio stats ──────────────────────────────────────
    if weights:
        w = np.array([weights.get(t, 0.0) for t in tickers], dtype=float)
        # normalise in case they don't sum to 1
        w = w / w.sum() if w.sum() > 0 else np.ones(n) / n
    else:
        w = np.ones(n) / n  # equal weight

    port_return, port_vol, port_sharpe = compute_portfolio_stats(
        w, mean_returns, cov_matrix, risk_free_rate=risk_free_rate
    )
    port_sortino = compute_sortino_ratio(w, ret_df, risk_free_rate=risk_free_rate)

    # Individual stock metrics
    individual_metrics = []
    for i, ticker in enumerate(tickers):
        s_ret = float(mean_returns[i] * 252 * 100)
        s_vol = float(ret_df[ticker].std() * np.sqrt(252) * 100)
        s_sharpe = (s_ret / 100 - risk_free_rate) / (s_vol / 100) if s_vol > 0 else 0
        individual_metrics.append({
            "ticker": ticker,
            "weight": round(float(w[i]), 4),
            "annual_return": round(s_ret, 2),
            "annual_volatility": round(s_vol, 2),
            "sharpe_ratio": round(s_sharpe, 4),
        })

    # ── Efficient Frontier ──────────────────────────────────────────────────
    ef_portfolios = build_efficient_frontier(
        mean_returns, cov_matrix, num_portfolios, risk_free_rate=risk_free_rate
    )
    max_sharpe, min_vol = find_optimal_portfolios(ef_portfolios)

    # Attach ticker labels to optimal portfolio weights
    def _label_weights(port: Dict) -> Dict[str, float]:
        return {t: round(port["weights"][i], 4) for i, t in enumerate(tickers)}

    max_sharpe["labeled_weights"] = _label_weights(max_sharpe)
    min_vol["labeled_weights"] = _label_weights(min_vol)

    # Reduce frontier data for response (keep every 3rd point to limit payload)
    # Sort by volatility first for a cleaner chart
    ef_portfolios_sorted = sorted(ef_portfolios, key=lambda p: p["volatility"])
    ef_sampled = ef_portfolios_sorted[::3]

    return {
        "tickers": tickers,
        "current_portfolio": {
            "weights": {t: round(float(w[i]), 4) for i, t in enumerate(tickers)},
            "annual_return": round(port_return * 100, 2),
            "annual_volatility": round(port_vol * 100, 2),
            "sharpe_ratio": round(port_sharpe, 4),
            "sortino_ratio": round(port_sortino, 4),
        },
        "individual_stocks": individual_metrics,
        "correlation": correlation_data,
        "efficient_frontier": [
            {"volatility": p["volatility"], "returns": p["returns"], "sharpe": p["sharpe"]}
            for p in ef_sampled
        ],
        "optimal_portfolios": {
            "max_sharpe": {
                "annual_return": max_sharpe["returns"],
                "annual_volatility": max_sharpe["volatility"],
                "sharpe_ratio": max_sharpe["sharpe"],
                "weights": max_sharpe["labeled_weights"],
            },
            "min_volatility": {
                "annual_return": min_vol["returns"],
                "annual_volatility": min_vol["volatility"],
                "sharpe_ratio": min_vol["sharpe"],
                "weights": min_vol["labeled_weights"],
            },
        },
        "data_points": len(price_df),
    }

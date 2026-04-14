"""
Broker Network Topology API Endpoints

Exposes the BrokerNetworkAnalyzer functionality as REST endpoints.

Routes:
  GET /broker-network/overview          — Market Maker Leaderboard + market stats
  GET /broker-network/graph             — Network graph data for frontend visualisation
  GET /broker-network/alerts            — Smart money alerts (distribution/accumulation)
  GET /broker-network/wash-trades       — Suspected wash trade pairs
  GET /broker-network/stock/{symbol}    — Stock-level broker activity breakdown
  GET /broker-network/broker/{id}       — Full profile for a specific broker
"""

import logging
from pathlib import Path
from typing import Any, Dict

import pandas as pd
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from backend.api.auth import get_current_user
from backend.database import get_db
from backend.ml_pipeline.broker_network import BrokerNetworkAnalyzer

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/broker-network", tags=["broker-network"])

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
FLOORSHEET_DATA_PATH = PROJECT_ROOT / "floorsheet_data.csv"


# ------------------------------------------------------------------ #
#  HELPERS                                                             #
# ------------------------------------------------------------------ #

def load_floorsheet() -> pd.DataFrame:
    """Load the floorsheet CSV from the project root."""
    if not FLOORSHEET_DATA_PATH.exists():
        raise FileNotFoundError(
            f"Floorsheet data not found at: {FLOORSHEET_DATA_PATH}\n"
            "Please ensure 'floorsheet_data.csv' is present in the project root."
        )
    return pd.read_csv(FLOORSHEET_DATA_PATH)


def convert_types(obj: Any) -> Any:
    """Recursively convert numpy/pandas types to native Python for JSON serialisation."""
    if isinstance(obj, list):
        return [convert_types(item) for item in obj]
    if isinstance(obj, dict):
        return {k: convert_types(v) for k, v in obj.items()}
    if isinstance(obj, (pd.Series, pd.DataFrame)):
        return obj.to_dict()
    if hasattr(obj, "item"):          # numpy scalar
        return obj.item()
    return obj


def _build_analyzer() -> BrokerNetworkAnalyzer:
    """Load data and construct a fully-built analyzer."""
    data = load_floorsheet()
    analyzer = BrokerNetworkAnalyzer(data)
    analyzer.build_network()
    return analyzer, data


# ------------------------------------------------------------------ #
#  ENDPOINTS                                                           #
# ------------------------------------------------------------------ #

@router.get("/overview")
async def get_network_overview(
    top_n: int = Query(default=15, ge=1, le=100),
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    **Market Maker Leaderboard**

    Returns the top `top_n` brokers ranked by a composite centrality score:

    - **PageRank (45%)** — Influence across the full network
    - **Betweenness (35%)** — Bridge role between institutional and retail flow
    - **Eigenvector (20%)** — Membership in the dominant power cluster

    Each broker entry also includes:
    - Net buying/selling direction
    - Total volume and transaction count
    - Unique stocks traded
    """
    try:
        logger.info(f"[broker-network] Overview requested by {current_user.email}")
        analyzer, data = _build_analyzer()

        leaderboard = analyzer.get_market_maker_leaderboard(top_n=top_n)

        market_stats = {
            "total_brokers": int(analyzer.G.number_of_nodes()),
            "total_trading_pairs": int(analyzer.G.number_of_edges()),
            "total_transactions": int(len(data)),
            "total_volume": int(data["quantity"].sum()),
            "total_value": float(data["amount"].sum()),
            "unique_stocks": int(data["symbol"].nunique()),
        }

        return {
            "status": "success",
            "leaderboard": convert_types(leaderboard),
            "market_stats": convert_types(market_stats),
        }

    except FileNotFoundError as e:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(e),
        )
    except Exception as e:
        logger.error(f"[broker-network/overview] {e}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to compute network overview: {str(e)}",
        )


@router.get("/graph")
async def get_network_graph(
    max_nodes: int = Query(default=50, ge=5, le=200),
    max_edges: int = Query(default=200, ge=10, le=1000),
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    **Network Graph Data**

    Returns nodes (brokers) and edges (trades) formatted for frontend
    visualisation libraries (D3, React Flow, vis.js, Cytoscape, etc.).

    - **Nodes** carry: `id`, `label`, `pagerank`, `betweenness`, `eigenvector`,
      `composite_score`, `net_direction`, `total_volume`, `size`
    - **Edges** carry: `source`, `target`, `weight` (quantity), `amount`, `transactions`

    Only the top `max_nodes` brokers by PageRank are included. Edges are
    trimmed to the top `max_edges` by weight.
    """
    try:
        logger.info(f"[broker-network] Graph requested by {current_user.email}")
        analyzer, _ = _build_analyzer()

        graph_data = analyzer.get_network_graph_data(
            max_nodes=max_nodes, max_edges=max_edges
        )

        return {
            "status": "success",
            "graph": convert_types(graph_data),
        }

    except FileNotFoundError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))
    except Exception as e:
        logger.error(f"[broker-network/graph] {e}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to generate network graph: {str(e)}",
        )


@router.get("/alerts")
async def get_market_alerts(
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    **Smart Money Alerts**

    Generates actionable intelligence alerts derived from network analysis:

    | Alert Type      | Meaning                                               |
    |-----------------|-------------------------------------------------------|
    | DISTRIBUTION    | Top brokers selling to retail — don't buy              |
    | ACCUMULATION    | Top brokers absorbing retail sells — watch for breakout|
    | DOMINANT_BUYER  | Single broker controls ≥30% of buying in a stock       |
    | WASH_TRADE_RISK | Circular trading detected — volume may be fake         |

    Alerts are sorted HIGH → MEDIUM severity.
    """
    try:
        logger.info(f"[broker-network] Alerts requested by {current_user.email}")
        analyzer, _ = _build_analyzer()

        alerts = analyzer.generate_market_alerts()

        return {
            "status": "success",
            "alerts": convert_types(alerts),
            "alert_count": len(alerts),
            "high_severity_count": sum(1 for a in alerts if a["severity"] == "HIGH"),
            "medium_severity_count": sum(1 for a in alerts if a["severity"] == "MEDIUM"),
        }

    except FileNotFoundError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))
    except Exception as e:
        logger.error(f"[broker-network/alerts] {e}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to generate market alerts: {str(e)}",
        )


@router.get("/wash-trades")
async def get_wash_trades(
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    **Wash Trade Detection**

    Flags broker pairs with highly symmetric round-trip volumes:

    - **HIGH risk** → symmetry ≥ 80%
    - **MEDIUM risk** → symmetry 60-79%

    Symmetry is defined as `(1 - |Vol_A→B - Vol_B→A| / Total) × 100`.
    """
    try:
        logger.info(f"[broker-network] Wash trades requested by {current_user.email}")
        analyzer, _ = _build_analyzer()

        wash_trades = analyzer.detect_wash_trades()

        return {
            "status": "success",
            "wash_trades": convert_types(wash_trades),
            "total_flagged": len(wash_trades),
            "high_risk_count": sum(1 for w in wash_trades if w["wash_trade_risk"] == "HIGH"),
            "medium_risk_count": sum(1 for w in wash_trades if w["wash_trade_risk"] == "MEDIUM"),
        }

    except FileNotFoundError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))
    except Exception as e:
        logger.error(f"[broker-network/wash-trades] {e}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to detect wash trades: {str(e)}",
        )


@router.get("/stock/{symbol}")
async def get_stock_broker_activity(
    symbol: str,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    **Stock-Level Broker Activity**

    Returns a buyer/seller breakdown for a specific stock including:
    - Top 10 buyers and sellers by quantity
    - VWAP, price range, total volume and value
    - Unique buyer/seller count
    """
    try:
        sym = symbol.strip().upper()
        logger.info(
            f"[broker-network] Stock activity for {sym} requested by {current_user.email}"
        )
        analyzer, _ = _build_analyzer()

        result = analyzer.get_stock_broker_activity(sym)

        if "error" in result:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=result["error"],
            )

        return {
            "status": "success",
            "data": convert_types(result),
        }

    except HTTPException:
        raise
    except FileNotFoundError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))
    except Exception as e:
        logger.error(f"[broker-network/stock/{symbol}] {e}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to analyse broker activity for {symbol}: {str(e)}",
        )


@router.get("/broker/{broker_id}")
async def get_broker_profile(
    broker_id: str,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    **Broker Intelligence Profile**

    Returns a comprehensive profile for a specific broker:

    - PageRank, Betweenness, and Eigenvector Centrality scores
    - Net buying/selling position and direction
    - In/out degree (how many unique brokers they interact with)
    - Top counterparties (who they buy from and sell to)
    - Top stocks bought and sold today
    """
    try:
        logger.info(
            f"[broker-network] Profile for broker {broker_id} "
            f"requested by {current_user.email}"
        )
        analyzer, _ = _build_analyzer()

        profile = analyzer.get_broker_profile(broker_id)

        if "error" in profile:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=profile["error"],
            )

        return {
            "status": "success",
            "profile": convert_types(profile),
        }

    except HTTPException:
        raise
    except FileNotFoundError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))
    except Exception as e:
        logger.error(f"[broker-network/broker/{broker_id}] {e}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to fetch profile for broker {broker_id}: {str(e)}",
        )

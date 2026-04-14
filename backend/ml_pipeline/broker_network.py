"""
Broker Network Topology Analysis

Treats the NEPSE market as a directed social network where:
  - Nodes = Brokers
  - Edges = Trading relationships (buyer -> seller)
  - Edge weight = Total quantity transacted

Applies three graph algorithms:
  1. PageRank           — Who is the true Market Maker?
  2. Betweenness Centrality — Who is the Bridge Broker (distribution/accumulation)?
  3. Eigenvector Centrality — Who belongs to the Dominant Power Cluster?

Also detects:
  - Wash Trades (circular trading, symmetric round-trip volumes)
  - Smart money accumulation/distribution signals per stock
  - Single-broker dominance (concentration risk)
"""

import pandas as pd
import numpy as np
import networkx as nx
import logging
from typing import Dict, List, Tuple, Optional, Any

logger = logging.getLogger(__name__)


class BrokerNetworkAnalyzer:
    """
    Broker Network Topology Analyzer.

    Builds a directed weighted graph from floorsheet transaction data and
    computes institutional-grade market microstructure signals.
    """

    def __init__(self, data: pd.DataFrame):
        """
        Initialize with floorsheet transaction data.

        Args:
            data: DataFrame with columns:
                  serial_no, transaction_no, symbol, buyer, seller, quantity, rate, amount
        """
        self.data = data.copy()

        # Normalise broker IDs to strings immediately
        self.data["buyer"] = self.data["buyer"].astype(str)
        self.data["seller"] = self.data["seller"].astype(str)

        # Graph objects
        self.G: Optional[nx.DiGraph] = None          # Directed (for PageRank, Betweenness)
        self.G_undirected: Optional[nx.Graph] = None  # Undirected (for Eigenvector)

        # Cached results
        self._pagerank: Dict[str, float] = {}
        self._betweenness: Dict[str, float] = {}
        self._eigenvector: Dict[str, float] = {}
        self._broker_stats: Dict[str, Dict] = {}
        self._built: bool = False

    # ------------------------------------------------------------------ #
    #  GRAPH CONSTRUCTION                                                  #
    # ------------------------------------------------------------------ #

    def build_network(self) -> nx.DiGraph:
        """
        Build a directed weighted graph from floorsheet transactions.

        Edge direction:  buyer -> seller
        Edge weight:     total quantity traded between that ordered pair

        Returns:
            Directed NetworkX graph
        """
        logger.info("Building broker trading network graph …")

        # Aggregate: sum quantity & amount for every (buyer, seller) pair
        edge_agg = (
            self.data
            .groupby(["buyer", "seller"])
            .agg(
                total_quantity=("quantity", "sum"),
                total_amount=("amount", "sum"),
                num_transactions=("quantity", "count"),
            )
            .reset_index()
        )

        # Directed graph
        self.G = nx.DiGraph()

        # Add every unique broker as a node (some may only appear on one side)
        all_brokers = (
            set(self.data["buyer"].unique()) | set(self.data["seller"].unique())
        )
        self.G.add_nodes_from(all_brokers)

        # Add weighted directed edges (skip self-loops)
        for _, row in edge_agg.iterrows():
            if row["buyer"] != row["seller"]:
                self.G.add_edge(
                    row["buyer"],
                    row["seller"],
                    weight=float(row["total_quantity"]),
                    amount=float(row["total_amount"]),
                    transactions=int(row["num_transactions"]),
                )

        # Undirected version for eigenvector centrality
        self.G_undirected = self.G.to_undirected()

        logger.info(
            f"Network built: {self.G.number_of_nodes()} brokers, "
            f"{self.G.number_of_edges()} directed trading pairs"
        )
        self._built = True
        return self.G

    def _ensure_built(self) -> None:
        """Lazily build the graph if not already constructed."""
        if not self._built:
            self.build_network()

    # ------------------------------------------------------------------ #
    #  CENTRALITY ALGORITHMS                                               #
    # ------------------------------------------------------------------ #

    def compute_pagerank(self, alpha: float = 0.85) -> Dict[str, float]:
        """
        Run PageRank on the directed broker graph.

        A broker has a HIGH PageRank score if:
          - Many other brokers trade with them as a counterparty
          - Those counterparties are themselves highly connected

        This identifies the true Market Makers — the institutional hubs
        that anchor the entire trading ecosystem.

        Args:
            alpha: Damping factor (Google standard = 0.85)

        Returns:
            Dict of broker_id -> normalised PageRank score (0-100)
        """
        self._ensure_built()
        logger.info("Computing PageRank …")

        raw = nx.pagerank(self.G, alpha=alpha, weight="weight")
        max_val = max(raw.values()) if raw else 1.0

        self._pagerank = {
            broker: round((score / max_val) * 100, 4)
            for broker, score in raw.items()
        }
        return self._pagerank

    def compute_betweenness(self) -> Dict[str, float]:
        """
        Compute Betweenness Centrality on the directed graph.

        A broker with HIGH Betweenness sits on the shortest path between
        many other broker pairs — they are the "Bridge Broker."

        In financial terms:
          - High Betweenness + Net Seller  → Distribution Phase (dump to retail)
          - High Betweenness + Net Buyer   → Accumulation Phase (absorbing retail sells)

        Returns:
            Dict of broker_id -> normalised Betweenness score (0-100)
        """
        self._ensure_built()
        logger.info("Computing Betweenness Centrality …")

        raw = nx.betweenness_centrality(self.G, weight="weight", normalized=True)
        max_val = max(raw.values()) if max(raw.values()) > 0 else 1.0

        self._betweenness = {
            broker: round((score / max_val) * 100, 4)
            for broker, score in raw.items()
        }
        return self._betweenness

    def compute_eigenvector(self) -> Dict[str, float]:
        """
        Compute Eigenvector Centrality on the undirected graph.

        Finds brokers that are connected to the most powerful other brokers.
        A high score means you are part of the Dominant Institutional Cartel.

        Falls back to Degree Centrality if power iteration fails to converge.

        Returns:
            Dict of broker_id -> normalised Eigenvector score (0-100)
        """
        self._ensure_built()
        logger.info("Computing Eigenvector Centrality …")

        try:
            raw = nx.eigenvector_centrality(
                self.G_undirected,
                weight="weight",
                max_iter=500,
                tol=1e-6,
            )
        except nx.PowerIterationFailedConvergence:
            logger.warning(
                "Eigenvector centrality did not converge — "
                "falling back to Degree Centrality."
            )
            raw = nx.degree_centrality(self.G_undirected)

        max_val = max(raw.values()) if max(raw.values()) > 0 else 1.0

        self._eigenvector = {
            broker: round((score / max_val) * 100, 4)
            for broker, score in raw.items()
        }
        return self._eigenvector

    def compute_all_centralities(self) -> Dict[str, Dict[str, float]]:
        """Run all three centrality algorithms and return results."""
        return {
            "pagerank": self.compute_pagerank(),
            "betweenness": self.compute_betweenness(),
            "eigenvector": self.compute_eigenvector(),
        }

    # ------------------------------------------------------------------ #
    #  BROKER STATISTICS                                                   #
    # ------------------------------------------------------------------ #

    def get_broker_stats(self) -> Dict[str, Dict]:
        """
        Compute per-broker buy/sell/net statistics from the raw transaction data.

        Returns:
            Dict of broker_id -> stats dict (total_bought, total_sold, net, etc.)
        """
        self._ensure_built()

        if self._broker_stats:
            return self._broker_stats

        buy_stats = (
            self.data
            .groupby("buyer")
            .agg(
                total_bought=("quantity", "sum"),
                buy_amount=("amount", "sum"),
                buy_transactions=("quantity", "count"),
                unique_stocks_bought=("symbol", "nunique"),
            )
            .reset_index()
            .rename(columns={"buyer": "broker"})
        )

        sell_stats = (
            self.data
            .groupby("seller")
            .agg(
                total_sold=("quantity", "sum"),
                sell_amount=("amount", "sum"),
                sell_transactions=("quantity", "count"),
                unique_stocks_sold=("symbol", "nunique"),
            )
            .reset_index()
            .rename(columns={"seller": "broker"})
        )

        merged = (
            pd.merge(buy_stats, sell_stats, on="broker", how="outer")
            .fillna(0)
        )
        merged["broker"] = merged["broker"].astype(str)
        merged["net_quantity"] = merged["total_bought"] - merged["total_sold"]
        merged["total_volume"] = merged["total_bought"] + merged["total_sold"]
        merged["net_direction"] = merged["net_quantity"].apply(
            lambda x: "NET_BUYER" if x > 0 else ("NET_SELLER" if x < 0 else "NEUTRAL")
        )

        self._broker_stats = {
            str(row["broker"]): row.to_dict()
            for _, row in merged.iterrows()
        }
        return self._broker_stats

    # ------------------------------------------------------------------ #
    #  MARKET MAKER LEADERBOARD                                            #
    # ------------------------------------------------------------------ #

    def get_market_maker_leaderboard(self, top_n: int = 15) -> List[Dict]:
        """
        Return the top N brokers ranked by a composite centrality score.

        Composite = PageRank × 0.45 + Betweenness × 0.35 + Eigenvector × 0.20

        Weights rationale:
          - PageRank carries the most weight (dominance in global routing)
          - Betweenness second (bridge role = information/flow control)
          - Eigenvector third (cluster prestige)

        Returns:
            List of broker dicts sorted by composite_score descending
        """
        pr = self.compute_pagerank()
        bc = self.compute_betweenness()
        ec = self.compute_eigenvector()
        stats = self.get_broker_stats()

        leaderboard = []
        for broker_id in pr.keys():
            s = stats.get(str(broker_id), {})
            composite = round(
                pr.get(broker_id, 0) * 0.45
                + bc.get(broker_id, 0) * 0.35
                + ec.get(broker_id, 0) * 0.20,
                2,
            )
            leaderboard.append({
                "broker_id": str(broker_id),
                "pagerank_score": round(pr.get(broker_id, 0), 2),
                "betweenness_score": round(bc.get(broker_id, 0), 2),
                "eigenvector_score": round(ec.get(broker_id, 0), 2),
                "composite_score": composite,
                "total_bought": int(s.get("total_bought", 0)),
                "total_sold": int(s.get("total_sold", 0)),
                "net_quantity": int(s.get("net_quantity", 0)),
                "total_volume": int(s.get("total_volume", 0)),
                "net_direction": s.get("net_direction", "UNKNOWN"),
                "buy_transactions": int(s.get("buy_transactions", 0)),
                "sell_transactions": int(s.get("sell_transactions", 0)),
                "unique_stocks": int(
                    max(
                        s.get("unique_stocks_bought", 0),
                        s.get("unique_stocks_sold", 0),
                    )
                ),
            })

        leaderboard.sort(key=lambda x: x["composite_score"], reverse=True)
        return leaderboard[:top_n]

    # ------------------------------------------------------------------ #
    #  WASH TRADE DETECTION                                                #
    # ------------------------------------------------------------------ #

    def detect_wash_trades(self) -> List[Dict]:
        """
        Detect suspected wash trades (circular/round-trip trading).

        Methodology:
          A wash trade is suspected when Broker A → Broker B AND Broker B → A
          exist with highly *symmetric* volumes (one side mirrors the other).

          Symmetry % = (1 - |Vol_AB - Vol_BA| / (Vol_AB + Vol_BA)) × 100

          ≥ 80% symmetry → HIGH risk
          ≥ 60% symmetry → MEDIUM risk

        Returns:
            List of suspected wash trade pairs sorted by symmetry (desc)
        """
        self._ensure_built()
        logger.info("Scanning for wash trade patterns …")

        wash_trades = []
        checked: set = set()

        for buyer, seller, fwd_data in self.G.edges(data=True):
            pair = tuple(sorted([buyer, seller]))
            if pair in checked:
                continue
            checked.add(pair)

            if not self.G.has_edge(seller, buyer):
                continue

            rev_data = self.G[seller][buyer]
            fwd_qty = fwd_data.get("weight", 0)
            rev_qty = rev_data.get("weight", 0)
            total = fwd_qty + rev_qty

            if total == 0:
                continue

            imbalance = abs(fwd_qty - rev_qty) / total
            symmetry = round((1 - imbalance) * 100, 2)

            if symmetry >= 60:
                wash_trades.append({
                    "broker_a": buyer,
                    "broker_b": seller,
                    "volume_a_to_b": int(fwd_qty),
                    "volume_b_to_a": int(rev_qty),
                    "symmetry_pct": symmetry,
                    "total_suspect_volume": int(total),
                    "transactions_a_to_b": int(fwd_data.get("transactions", 0)),
                    "transactions_b_to_a": int(rev_data.get("transactions", 0)),
                    "wash_trade_risk": "HIGH" if symmetry >= 80 else "MEDIUM",
                })

        wash_trades.sort(key=lambda x: x["symmetry_pct"], reverse=True)
        logger.info(f"Detected {len(wash_trades)} suspected wash trade pairs")
        return wash_trades

    # ------------------------------------------------------------------ #
    #  STOCK-LEVEL BROKER ACTIVITY                                         #
    # ------------------------------------------------------------------ #

    def get_stock_broker_activity(self, symbol: str) -> Dict:
        """
        Get broker-level buy/sell breakdown for a specific stock.

        Args:
            symbol: Stock ticker (e.g. "AHL")

        Returns:
            Dict with top buyers, top sellers, VWAP, volume, price range
        """
        stock_data = self.data[self.data["symbol"] == symbol]

        if len(stock_data) == 0:
            return {"error": f"No transactions found for symbol '{symbol}'"}

        total_qty = stock_data["quantity"].sum()
        total_amt = stock_data["amount"].sum()
        vwap = float(total_amt / total_qty) if total_qty > 0 else 0.0

        top_buyers = (
            stock_data.groupby("buyer")
            .agg(quantity=("quantity", "sum"), amount=("amount", "sum"),
                 transactions=("quantity", "count"), avg_price=("rate", "mean"))
            .reset_index()
            .rename(columns={"buyer": "broker"})
            .sort_values("quantity", ascending=False)
            .head(10)
        )
        top_buyers["role"] = "BUYER"

        top_sellers = (
            stock_data.groupby("seller")
            .agg(quantity=("quantity", "sum"), amount=("amount", "sum"),
                 transactions=("quantity", "count"), avg_price=("rate", "mean"))
            .reset_index()
            .rename(columns={"seller": "broker"})
            .sort_values("quantity", ascending=False)
            .head(10)
        )
        top_sellers["role"] = "SELLER"

        price_min = float(stock_data["rate"].min())
        price_max = float(stock_data["rate"].max())
        price_range_pct = (
            round((price_max - price_min) / price_min * 100, 2)
            if price_min > 0 else 0.0
        )

        return {
            "symbol": symbol,
            "total_transactions": int(len(stock_data)),
            "total_volume": int(total_qty),
            "total_value": float(total_amt),
            "vwap": round(vwap, 2),
            "price_min": price_min,
            "price_max": price_max,
            "price_range_pct": price_range_pct,
            "unique_buyers": int(stock_data["buyer"].nunique()),
            "unique_sellers": int(stock_data["seller"].nunique()),
            "top_buyers": top_buyers.to_dict("records"),
            "top_sellers": top_sellers.to_dict("records"),
        }

    # ------------------------------------------------------------------ #
    #  SMART MONEY ALERTS                                                  #
    # ------------------------------------------------------------------ #

    def generate_market_alerts(self) -> List[Dict]:
        """
        Generate actionable intelligence alerts based on network analysis.

        Alert Types
        -----------
        DISTRIBUTION   – Top-tier (high-PageRank) brokers selling to peripheral retail
        ACCUMULATION   – Top-tier brokers absorbing sells from peripheral brokers
        DOMINANT_BUYER – Single broker controls ≥ 30% of buying for a stock
        WASH_TRADE_RISK – Market-wide flag when high-risk circular trades are detected

        Returns:
            List of alert dicts sorted HIGH → MEDIUM → LOW severity
        """
        pr = self.compute_pagerank()
        broker_stats = self.get_broker_stats()

        # Top 5 brokers by PageRank = "Smart Money" / "Market Makers"
        sorted_by_pr = sorted(pr.keys(), key=lambda x: pr.get(x, 0), reverse=True)
        top_brokers = set(sorted_by_pr[:5])
        # Bottom third = peripheral retail
        cutoff = max(1, len(sorted_by_pr) // 3)
        bottom_brokers = set(sorted_by_pr[-cutoff:])

        alerts: List[Dict] = []

        for symbol in self.data["symbol"].unique():
            stock_data = self.data[self.data["symbol"] == symbol]
            total_volume = stock_data["quantity"].sum()

            if total_volume == 0:
                continue

            # --- Distribution signal ---
            dist_qty = stock_data[
                stock_data["seller"].isin(top_brokers)
                & stock_data["buyer"].isin(bottom_brokers)
            ]["quantity"].sum()
            dist_ratio = dist_qty / total_volume * 100

            if dist_ratio >= 20:
                alerts.append({
                    "type": "DISTRIBUTION",
                    "severity": "HIGH" if dist_ratio >= 40 else "MEDIUM",
                    "symbol": symbol,
                    "message": (
                        f"Smart money is DISTRIBUTING {symbol}. "
                        f"Top-tier brokers sold {dist_ratio:.1f}% of today's volume "
                        f"to retail-tier accounts."
                    ),
                    "action": (
                        "AVOID BUYING — Institutional players are offloading "
                        "inventory to retail investors."
                    ),
                    "metric": round(dist_ratio, 2),
                })

            # --- Accumulation signal ---
            acc_qty = stock_data[
                stock_data["buyer"].isin(top_brokers)
                & stock_data["seller"].isin(bottom_brokers)
            ]["quantity"].sum()
            acc_ratio = acc_qty / total_volume * 100

            if acc_ratio >= 20:
                alerts.append({
                    "type": "ACCUMULATION",
                    "severity": "HIGH" if acc_ratio >= 40 else "MEDIUM",
                    "symbol": symbol,
                    "message": (
                        f"Smart money is ACCUMULATING {symbol}. "
                        f"Top-tier brokers absorbed {acc_ratio:.1f}% of retail selling today."
                    ),
                    "action": (
                        "WATCH CLOSELY — Institutional players may be building a "
                        "position. A breakout could follow."
                    ),
                    "metric": round(acc_ratio, 2),
                })

            # --- Dominant buyer alert ---
            buyer_totals = stock_data.groupby("buyer")["quantity"].sum()
            if len(buyer_totals) > 0:
                max_buyer_pct = float(buyer_totals.max() / total_volume * 100)
                max_buyer_id = buyer_totals.idxmax()

                if max_buyer_pct >= 30:
                    alerts.append({
                        "type": "DOMINANT_BUYER",
                        "severity": "HIGH" if max_buyer_pct >= 50 else "MEDIUM",
                        "symbol": symbol,
                        "message": (
                            f"Broker {max_buyer_id} controls {max_buyer_pct:.1f}% "
                            f"of all buying in {symbol} today."
                        ),
                        "action": (
                            "Monitor closely — single-entity dominance suggests a "
                            "coordinated or informed move."
                        ),
                        "metric": round(max_buyer_pct, 2),
                    })

        # --- Global wash trade alert ---
        wash_trades = self.detect_wash_trades()
        high_risk = [w for w in wash_trades if w["wash_trade_risk"] == "HIGH"]
        if high_risk:
            alerts.append({
                "type": "WASH_TRADE_RISK",
                "severity": "HIGH",
                "symbol": "MARKET",
                "message": (
                    f"{len(high_risk)} broker pairs show HIGH-risk circular trading today. "
                    f"{len(wash_trades)} total suspicious pairs flagged."
                ),
                "action": (
                    "Volume figures in affected stocks may be artificially inflated. "
                    "Do not chase volume spikes."
                ),
                "metric": len(high_risk),
            })

        severity_order = {"HIGH": 0, "MEDIUM": 1, "LOW": 2}
        alerts.sort(key=lambda x: severity_order.get(x["severity"], 3))
        return alerts

    # ------------------------------------------------------------------ #
    #  NETWORK GRAPH DATA (for frontend visualisation)                     #
    # ------------------------------------------------------------------ #

    def get_network_graph_data(
        self,
        max_nodes: int = 50,
        max_edges: int = 200,
    ) -> Dict:
        """
        Return network data formatted for frontend graph visualisation
        (e.g., React Flow, D3, vis.js).

        Only the top `max_nodes` brokers by PageRank are included to keep
        the visualisation readable.

        Returns:
            Dict with keys: nodes, edges, stats
        """
        pr = self.compute_pagerank()
        bc = self.compute_betweenness()
        ec = self.compute_eigenvector()
        stats = self.get_broker_stats()

        sorted_brokers = sorted(pr.keys(), key=lambda x: pr.get(x, 0), reverse=True)
        top_set = set(sorted_brokers[:max_nodes])

        # ---- Nodes ----
        nodes = []
        for broker in top_set:
            s = stats.get(broker, {})
            net_qty = s.get("net_quantity", 0)
            composite = round(
                pr.get(broker, 0) * 0.45
                + bc.get(broker, 0) * 0.35
                + ec.get(broker, 0) * 0.20,
                2,
            )
            nodes.append({
                "id": broker,
                "label": f"Broker {broker}",
                "pagerank": round(pr.get(broker, 0), 2),
                "betweenness": round(bc.get(broker, 0), 2),
                "eigenvector": round(ec.get(broker, 0), 2),
                "composite_score": composite,
                "net_quantity": int(net_qty),
                "net_direction": (
                    "NET_BUYER" if net_qty > 0
                    else ("NET_SELLER" if net_qty < 0 else "NEUTRAL")
                ),
                "total_volume": int(s.get("total_volume", 0)),
                # Node size hint for renderer: scaled 5-60
                "size": max(5.0, min(60.0, pr.get(broker, 0) * 0.6)),
            })

        # ---- Edges (only between top brokers) ----
        edges = []
        for u, v, edata in self.G.edges(data=True):
            if u in top_set and v in top_set:
                edges.append({
                    "source": u,
                    "target": v,
                    "weight": float(edata.get("weight", 0)),
                    "amount": float(edata.get("amount", 0)),
                    "transactions": int(edata.get("transactions", 0)),
                })

        edges.sort(key=lambda x: x["weight"], reverse=True)
        edges = edges[:max_edges]

        return {
            "nodes": nodes,
            "edges": edges,
            "stats": {
                "total_brokers": self.G.number_of_nodes(),
                "total_trading_pairs": self.G.number_of_edges(),
                "displayed_brokers": len(nodes),
                "displayed_edges": len(edges),
            },
        }

    # ------------------------------------------------------------------ #
    #  INDIVIDUAL BROKER PROFILE                                           #
    # ------------------------------------------------------------------ #

    def get_broker_profile(self, broker_id: str) -> Dict:
        """
        Return a complete intelligence profile for a single broker.

        Includes:
          - All three centrality scores
          - Buy / sell breakdown
          - Top counterparties (who they trade with most)
          - Top stocks traded
          - Network degree (how many unique brokers they interact with)

        Args:
            broker_id: Broker identifier (as string or int)

        Returns:
            Profile dict, or {'error': ...} if broker not found
        """
        self._ensure_built()

        pr = self.compute_pagerank()
        bc = self.compute_betweenness()
        ec = self.compute_eigenvector()

        bid = str(broker_id)

        if bid not in self.G.nodes():
            return {"error": f"Broker '{broker_id}' not found in today's network"}

        as_buyer = self.data[self.data["buyer"] == bid]
        as_seller = self.data[self.data["seller"] == bid]

        total_bought = int(as_buyer["quantity"].sum())
        total_sold = int(as_seller["quantity"].sum())
        net_qty = total_bought - total_sold

        top_bought_from = (
            as_buyer.groupby("seller")["quantity"].sum()
            .sort_values(ascending=False).head(5).to_dict()
        )
        top_sold_to = (
            as_seller.groupby("buyer")["quantity"].sum()
            .sort_values(ascending=False).head(5).to_dict()
        )
        stocks_bought = (
            as_buyer.groupby("symbol")["quantity"].sum()
            .sort_values(ascending=False).head(10).to_dict()
        )
        stocks_sold = (
            as_seller.groupby("symbol")["quantity"].sum()
            .sort_values(ascending=False).head(10).to_dict()
        )

        composite = round(
            pr.get(bid, 0) * 0.45
            + bc.get(bid, 0) * 0.35
            + ec.get(bid, 0) * 0.20,
            2,
        )

        return {
            "broker_id": bid,
            "pagerank_score": round(pr.get(bid, 0), 2),
            "betweenness_score": round(bc.get(bid, 0), 2),
            "eigenvector_score": round(ec.get(bid, 0), 2),
            "composite_score": composite,
            "total_bought": total_bought,
            "total_sold": total_sold,
            "net_quantity": net_qty,
            "net_direction": (
                "NET_BUYER" if net_qty > 0
                else ("NET_SELLER" if net_qty < 0 else "NEUTRAL")
            ),
            "buy_transactions": int(len(as_buyer)),
            "sell_transactions": int(len(as_seller)),
            "unique_stocks": int(
                len(
                    set(as_buyer["symbol"].unique())
                    | set(as_seller["symbol"].unique())
                )
            ),
            "degree_in": int(self.G.in_degree(bid)),
            "degree_out": int(self.G.out_degree(bid)),
            "top_bought_from": {str(k): int(v) for k, v in top_bought_from.items()},
            "top_sold_to": {str(k): int(v) for k, v in top_sold_to.items()},
            "stocks_bought": {str(k): int(v) for k, v in stocks_bought.items()},
            "stocks_sold": {str(k): int(v) for k, v in stocks_sold.items()},
        }


# ------------------------------------------------------------------ #
#  CONVENIENCE FUNCTION                                                #
# ------------------------------------------------------------------ #

def run_network_analysis(
    df: pd.DataFrame,
) -> Tuple[List[Dict], Dict, List[Dict], List[Dict]]:
    """
    Run a full broker network analysis in one call.

    Args:
        df: Raw floorsheet DataFrame

    Returns:
        Tuple of (leaderboard, graph_data, alerts, wash_trades)
    """
    analyzer = BrokerNetworkAnalyzer(df)
    analyzer.build_network()

    leaderboard = analyzer.get_market_maker_leaderboard(top_n=15)
    graph_data = analyzer.get_network_graph_data()
    alerts = analyzer.generate_market_alerts()
    wash_trades = analyzer.detect_wash_trades()

    return leaderboard, graph_data, alerts, wash_trades


# ------------------------------------------------------------------ #
#  STANDALONE DEMO                                                     #
# ------------------------------------------------------------------ #

if __name__ == "__main__":
    import sys

    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s — %(name)s — %(levelname)s — %(message)s",
    )

    csv_path = sys.argv[1] if len(sys.argv) > 1 else "floorsheet_data.csv"

    logger.info(f"Loading data from {csv_path} …")
    df = pd.read_csv(csv_path)
    logger.info(f"Loaded {len(df):,} transactions")

    leaderboard, graph_data, alerts, wash_trades = run_network_analysis(df)

    print("\n" + "=" * 70)
    print("  MARKET MAKER LEADERBOARD (Top 15 by Composite Score)")
    print("=" * 70)
    for i, b in enumerate(leaderboard, 1):
        print(
            f"{i:2}. Broker {b['broker_id']:>4}  |  "
            f"Composite: {b['composite_score']:5.1f}  |  "
            f"PageRank: {b['pagerank_score']:5.1f}  |  "
            f"Betweenness: {b['betweenness_score']:5.1f}  |  "
            f"{b['net_direction']}"
        )

    print("\n" + "=" * 70)
    print(f"  ALERTS ({len(alerts)} total)")
    print("=" * 70)
    for a in alerts[:10]:
        print(f"[{a['severity']:6}] [{a['type']:16}] {a['symbol']:8}  {a['message'][:70]}")

    print("\n" + "=" * 70)
    print(f"  SUSPECTED WASH TRADES ({len(wash_trades)} pairs)")
    print("=" * 70)
    for w in wash_trades[:10]:
        print(
            f"Broker {w['broker_a']:>4} ↔ Broker {w['broker_b']:>4}  |  "
            f"Symmetry: {w['symmetry_pct']:5.1f}%  |  Risk: {w['wash_trade_risk']}"
        )

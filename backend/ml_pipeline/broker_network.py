"""
BROKER NETWORK ANALYSIS - Simplified Explanation
==================================================

This module analyzes how brokers interact in the NEPSE stock market to identify:
1. Important brokers (Market Makers)
2. Suspicious trading patterns (Wash Trades)
3. Smart money movements (when big players buy/sell)

Think of it as a social network for brokers:
- Each broker = a person
- A trade from Broker A to Broker B = A sends stock to B
- How much they trade = strength of their relationship

█ WHAT PROBLEMS DOES IT SOLVE?
├─ Identify who controls the market (top brokers)
├─ Spot when big players are loading up on stocks (accumulation)
├─ Spot when big players are dumping stocks (distribution)
├─ Find suspicious circular trades (wash trades)
└─ Understand broker influence and position

█ HOW IT WORKS (3 algorithms):
├─ PageRank: Finds "celebrity" brokers everyone trades with
├─ Betweenness: Finds "bridge" brokers who connect others
└─ Eigenvector: Finds brokers in the "power circle"

█ SCORING RECAP:
├─ Scores go from 0-100 (higher = more important)
├─ Composite = weighted average of all 3 scores
└─ Used to rank brokers by overall market influence
"""

import pandas as pd
import numpy as np
import networkx as nx
import logging
from typing import Dict, List, Tuple, Optional, Any

logger = logging.getLogger(__name__)


class BrokerNetworkAnalyzer:
    """
    Analyzes broker trading patterns to find market insights.
    
    SIMPLE EXPLANATION:
    - Collects all trades from a day's data
    - Builds a network showing who trades with whom
    - Calculates importance scores for each broker
    - Identifies trading patterns and risks
    
    USAGE EXAMPLE:
    ```
    import pandas as pd
    analyzer = BrokerNetworkAnalyzer(df)
    
    # Get top brokers
    top_brokers = analyzer.get_market_maker_leaderboard()
    
    # Get alerts (suspicious activity)
    alerts = analyzer.generate_market_alerts()
    ```
    """

    def __init__(self, data: pd.DataFrame):
        """
        Initialize the analyzer with trading data.

        WHAT IS EXPECTED:
        The DataFrame should have these columns:
        - serial_no: Transaction ID
        - transaction_no: Trade ID  
        - symbol: Stock ticker (e.g., "AHL", "ADBL")
        - buyer: Broker ID who is buying
        - seller: Broker ID who is selling
        - quantity: How many shares changed hands
        - rate: Price per share
        - amount: Total value (quantity × rate)
        
        WHAT HAPPENS:
        - Makes internal copy so we don't modify your data
        - Converts broker IDs to text (strings)
        - Prepares storage for calculated scores
        - Waits for you to call build_network()

        Args:
            data: DataFrame with transaction details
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
        Create a graph showing all broker relationships.
        
        WHAT GETS BUILT:
        Think of this as a directed arrow diagram:
        
        Broker A → Broker B  (amount: 500 units)
        Broker B → Broker C  (amount: 200 units)
        etc.
        
        Each arrow represents: "Broker A sold 500 shares to Broker B"
        
        Why "Directed"? Because it matters WHO buys and WHO sells
        (A→B is different from B→A)
        
        WHAT GETS STORED:
        - Each broker is a node (point on graph)
        - Each trading pair is an edge (arrow between brokers)
        - Edge weight = total quantity they traded
        - Also tracks amount and transaction count

        Returns:
            A network graph object (don't need to understand this)
        """
        logger.info("Building broker trading network graph …")

        # STEP 1: Group all trades by buyer-seller pair
        # Result: Each (buyer, seller) pair has its total quantity and amount
        # This is like: "Broker A bought 5000 shares from Broker B in multiple trades"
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

        # STEP 2: Create the directed graph object
        self.G = nx.DiGraph()

        # STEP 3: Add all unique brokers as nodes
        # We need BOTH buyers and sellers in case someone only appeared on one side
        all_brokers = (
            set(self.data["buyer"].unique()) | set(self.data["seller"].unique())
        )
        self.G.add_nodes_from(all_brokers)

        # STEP 4: Add directed edges (arrows) between brokers
        # Skip self-trades (A trading with themselves) as they're not meaningful
        for _, row in edge_agg.iterrows():
            if row["buyer"] != row["seller"]:
                self.G.add_edge(
                    row["buyer"],
                    row["seller"],
                    weight=float(row["total_quantity"]),
                    amount=float(row["total_amount"]),
                    transactions=int(row["num_transactions"]),
                )

        # STEP 5: Create undirected version for eigenvector calculation
        # (Some algorithms need undirected graphs)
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
        Calculate which brokers are the most important (like Google's PageRank).
        
        SIMPLE EXPLANATION:
        Imagine brokers vote for each other through trades:
        - If Broker A trades with Broker B, A is voting for B
        - BUT votes from important brokers count MORE
        - A broker who hardly anyone trades with = not important
        - A broker everyone wants to trade with = VERY important
        
        EXAMPLE:
        Broker 123 has score 75 = "Broker 123 is VERY important"
        Broker 456 has score 20 = "Broker 456 is less important"
        
        WHY THIS MATTERS:
        High PageRank brokers are Market Makers. They're the hub everyone
        goes through, so they have power and information advantage.
        
        SCORE RANGE: 0 (not important) to 100 (extremely important)

        Args:
            alpha: Google's magic formula (0.85 is standard, don't change)

        Returns:
            Dictionary: broker_id → score (0-100)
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
        Find "Bridge Brokers" who connect different parts of the market.
        
        SIMPLE EXPLANATION:
        Imagine trading paths between brokers:
        
        Broker A → Broker B → Broker C
        
        If you want to get from A to C, you MUST go through B.
        Broker B is a "bridge" - they control access!
        
        High Betweenness means:
        - Many trading paths must go through this broker
        - They're in the middle of everything
        - They control information flow
        - They can accumulate retail sells or dump inventory
        
        REAL MARKET MEANING:
        • High Betweenness + Selling = DISTRIBUTION (dumping to retail)
        • High Betweenness + Buying = ACCUMULATION (absorbing retail sells)
        
        EXAMPLE:
        Broker 789 has Betweenness 85 = "Big player, very central position"
        
        SCORE RANGE: 0 (nobody needs them) to 100 (everyone goes through them)

        Returns:
            Dictionary: broker_id → score (0-100)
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
        Find brokers in the "power circle" (connected to other powerful brokers).
        
        SIMPLE EXPLANATION:
        You're important if you hang out with important people.
        
        Example:
        • If you only know unknown people → you get a low score
        • If you know CEOs and famous investors → you get a high score
        
        HIGH EIGENVECTOR means:
        - You trade with other important brokers
        - You're part of the "Inner Circle"
        - You're in the Dominant Institutional Cartel
        
        This is like "prestige by association" in social networks.
        
        SCORE RANGE: 0 (outsider) to 100 (part of power circle)
        
        NOTE: If calculation fails, falls back to simpler "just count connections"

        Returns:
            Dictionary: broker_id → score (0-100)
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
        Calculate how much each broker bought and sold.
        
        WHAT YOU GET:
        For each broker, calculates:
        - total_bought: Total shares bought
        - total_sold: Total shares sold  
        - net_quantity: bought - sold (positive = net buyer, negative = net seller)
        - total_volume: bought + sold (activity level)
        - net_direction: "NET_BUYER", "NET_SELLER", or "NEUTRAL"
        - Number of stocks they traded
        - Number of transactions
        
        Real-world example:
        {
            "broker_123": {
                "total_bought": 50000,
                "total_sold": 30000,
                "net_quantity": 20000,  # Bought 20000 more than sold
                "net_direction": "NET_BUYER",
                "total_volume": 80000  # Traded 80000 total
            }
        }

        Returns:
            Dictionary: broker_id → stats dictionary
        """
        self._ensure_built()

        if self._broker_stats:
            return self._broker_stats  # Return cached results if already computed

        # PART 1: Analyze all BUYING activity
        # Group by buyer to see who bought what and how much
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

        # PART 2: Analyze all SELLING activity
        # Group by seller to see who sold what and how much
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

        # PART 3: Combine buy and sell data
        # Some brokers may only buy or only sell, so use "outer" join (include both)
        merged = (
            pd.merge(buy_stats, sell_stats, on="broker", how="outer")
            .fillna(0)  # If a broker didn't buy, fill with 0, same for sell
        )
        merged["broker"] = merged["broker"].astype(str)
        
        # PART 4: Calculate net position
        merged["net_quantity"] = merged["total_bought"] - merged["total_sold"]
        merged["total_volume"] = merged["total_bought"] + merged["total_sold"]
        
        # PART 5: Label each broker's style
        # Are they a buyer, seller, or neutral?
        merged["net_direction"] = merged["net_quantity"].apply(
            lambda x: "NET_BUYER" if x > 0 else ("NET_SELLER" if x < 0 else "NEUTRAL")
        )

        # PART 6: Convert to dictionary for easy lookup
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
        GET THE TOP BROKERS - Ranked by overall importance.
        
        WHAT IS A LEADERBOARD?
        Rankings like in sports, but for brokers:
        
        Rank 1: Broker with highest combined influence
        Rank 2: Second most important
        ... and so on
        
        HOW IS IMPORTANCE CALCULATED?
        It's a blend of 3 scores (like grading a student):
        
        Composite Score = (PageRank × 0.45)  +  (Betweenness × 0.35)  +  (Eigenvector × 0.20)
                          ↑ most important   ↑ medium important      ↑ less important
        
        WHY THIS BLEND?
        - PageRank (45%): Shows who's central to everything
        - Betweenness (35%): Shows who bridges different markets
        - Eigenvector (20%): Shows who's in the power circle
        
        EXAMPLE OUTPUT:
        [
            {
                "broker_id": "123",
                "composite_score": 87.5,  ← Combined importance
                "pagerank_score": 92,     ← PageRank component
                "betweenness_score": 78,  ← Betweenness component  
                "eigenvector_score": 85,  ← Eigenvector component
                "net_direction": "NET_BUYER",
                "total_volume": 150000,
                ...
            },
            ...
        ]

        Args:
            top_n: How many brokers to return (default 15)

        Returns:
            List of top brokers with scores, sorted best to worst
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
        Find "Wash Trades" - suspicious circular trades between broker pairs.
        
        WHAT IS A WASH TRADE?
        Imagine two brokers doing this:
        
        Day 1:
        - Broker A sells 1000 shares to Broker B at Rs. 100 = Rs. 100,000
        - Broker B sells 1000 shares to Broker A at Rs. 100 = Rs. 100,000
        
        Total volume reported = 2,000 shares
        But REAL value change = 0 (they're back where they started)
        
        This is WASH TRADING - faking volume to manipulate the market!
        
        HOW WE DETECT IT:
        We look for broker pairs where:
        - A → B traded 950 shares
        - B → A traded 1000 shares
        - The volumes are VERY SIMILAR (symmetric)
        
        Symmetry % shows how similar:
        - 100% = Perfectly matched (max suspicious)
        - 60%  = Fairly similar
        - 0%   = Completely opposite (not suspicious)
        
        CLASSIFICATION:
        - ≥80% symmetry → HIGH risk (very suspicious)
        - ≥60% symmetry → MEDIUM risk (worth investigating)
        - <60% symmetry → Not considered wash trade

        Returns:
            List of suspected wash trades sorted by suspicion level (highest first)
            
        EXAMPLE OUTPUT:
        [
            {
                "broker_a": "123",
                "broker_b": "456",
                "volume_a_to_b": 950,
                "volume_b_to_a": 1000,
                "symmetry_pct": 95.2,  ← Very suspicious!
                "wash_trade_risk": "HIGH"
            }
        ]
        """
        self._ensure_built()
        logger.info("Scanning for wash trade patterns …")

        wash_trades = []
        checked: set = set()

        # Loop through all directed edges (A → B trades)
        for buyer, seller, fwd_data in self.G.edges(data=True):
            # Create a unique pair so we check each broker-pair only once
            # (Avoid checking A→B and B→A as separate pairs)
            pair = tuple(sorted([buyer, seller]))
            if pair in checked:
                continue
            checked.add(pair)

            # Check: Is there a REVERSE edge? (seller → buyer)
            # If A→B exists but B→A doesn't, it's not a potential wash trade
            if not self.G.has_edge(seller, buyer):
                continue

            # STEP 1: Get volumes in both directions
            rev_data = self.G[seller][buyer]
            fwd_qty = fwd_data.get("weight", 0)  # A sold to B
            rev_qty = rev_data.get("weight", 0)  # B sold back to A
            total = fwd_qty + rev_qty

            if total == 0:
                continue

            # STEP 2: Calculate how "circular" this trade is
            # If A→B = 1000 and B→A = 1000, they're perfectly circular (100%)
            # If A→B = 1000 and B→A = 500, they're partially circular (~67%)
            imbalance = abs(fwd_qty - rev_qty) / total
            symmetry = round((1 - imbalance) * 100, 2)

            # STEP 3: Only flag if sufficiently suspicious (≥60% circular)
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

        # Sort by most suspicious first
        wash_trades.sort(key=lambda x: x["symmetry_pct"], reverse=True)
        logger.info(f"Detected {len(wash_trades)} suspected wash trade pairs")
        return wash_trades

    # ------------------------------------------------------------------ #
    #  STOCK-LEVEL BROKER ACTIVITY                                         #
    # ------------------------------------------------------------------ #

    def get_stock_broker_activity(self, symbol: str) -> Dict:
        """
        Get the detailed trading breakdown for ONE stock.
        
        WHAT YOU LEARN:
        For a stock like "AHL":
        - Who bought it and how much?
        - Who sold it and how much?
        - At what prices?
        - What percentage did top players control?
        - Overall market price range
        
        KEY METRICS:
        - VWAP (Volume-Weighted Average Price) = Fair price today
        - Top 10 Buyers = Brokers who bought the most
        - Top 10 Sellers = Brokers who sold the most
        - Price Range = Difference between high and low
        
        REAL-WORLD USE:
        "Who's buying AHL today? Are big players interested?" 
        → Look at top_buyers and their volumes
        
        EXAMPLE OUTPUT:
        {
            "symbol": "AHL",
            "total_transactions": 250,
            "total_volume": 50000,
            "vwap": 225.50,  ← Fair price
            "price_min": 220,
            "price_max": 230,
            "top_buyers": [  ← Sorted by quantity
                {"broker": "123", "quantity": 5000, "role": "BUYER"},
                {"broker": "456", "quantity": 3000, "role": "BUYER"}
            ],
            "top_sellers": [
                {"broker": "789", "quantity": 4500, "role": "SELLER"}
            ]
        }

        Args:
            symbol: Stock ticker code (e.g., "AHL", "ADBL", "NABIL")

        Returns:
            Dict with all activity details for that stock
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
        AUTOMATIC ALERTS: Smart money movements and trading risks!
        
        This automatically scans the market and raises flags when:
        
        ═══════════════════════════════════════════════════════════
        1️⃣  DISTRIBUTION ALERT
        ═══════════════════════════════════════════════════════════
        
        WHAT IT MEANS:
        Top institutional brokers are SELLING to retail brokers.
        
        PLAIN ENGLISH:
        "Smart money is OFFLOADING this stock to regular traders"
        
        WHAT TO DO:
        ⚠️ CAUTION - Don't buy, price may fall
        
        TRIGGERS WHEN:
        ≥20% of day's volume is top brokers selling to retail
        (≥40% = especially strong signal)
        
        ═══════════════════════════════════════════════════════════
        2️⃣  ACCUMULATION ALERT
        ═══════════════════════════════════════════════════════════
        
        WHAT IT MEANS:
        Top institutional brokers are BUYING from retail brokers.
        
        PLAIN ENGLISH:
        "Smart money is LOADING UP on this stock"
        
        WHAT TO DO:
        👀 WATCH CAREFULLY - A rally may come after
        
        TRIGGERS WHEN:
        ≥20% of day's volume is retail selling to top brokers
        (≥40% = especially strong signal)
        
        ═══════════════════════════════════════════════════════════
        3️⃣  DOMINANT BUYER ALERT
        ═══════════════════════════════════════════════════════════
        
        WHAT IT MEANS:
        ONE broker is buying ≥30% of all buying in this stock.
        
        PLAIN ENGLISH:
        "One broker has massive control of buying today"
        
        WHAT TO DO:
        🔍 INVESTIGATE - Is this coordinated or informed buying?
        
        TRIGGERS WHEN:
        Single broker buys ≥30% of volume
        (≥50% = concentration risk!)
        
        ═══════════════════════════════════════════════════════════
        4️⃣  WASH TRADE RISK ALERT (Market-wide)
        ═══════════════════════════════════════════════════════════
        
        WHAT IT MEANS:
        Multiple broker pairs are trading in circles.
        
        PLAIN ENGLISH:
        "Market volume may be artificially inflated"
        
        WHAT TO DO:
        📊 DON'T chase volume spikes - actual volume may be lower
        
        TRIGGERS WHEN:
        Multiple pairs show ≥80% circular (wash) trading

        Returns:
            Sorted list of alerts (HIGH severity first, then MEDIUM, then LOW)
        """
        pr = self.compute_pagerank()
        broker_stats = self.get_broker_stats()

        # STEP 1: Define what "Smart Money" and "Retail" mean
        # Smart Money = Top 5 brokers by PageRank (market leaders)
        # Retail = Bottom third brokers (peripheral players)
        sorted_by_pr = sorted(pr.keys(), key=lambda x: pr.get(x, 0), reverse=True)
        top_brokers = set(sorted_by_pr[:5])
        # Bottom third = peripheral retail
        cutoff = max(1, len(sorted_by_pr) // 3)
        bottom_brokers = set(sorted_by_pr[-cutoff:])

        alerts: List[Dict] = []

        # STEP 2: Scan each stock for patterns
        for symbol in self.data["symbol"].unique():
            stock_data = self.data[self.data["symbol"] == symbol]
            total_volume = stock_data["quantity"].sum()

            if total_volume == 0:
                continue

            # 🔴 ALERT TYPE 1: DISTRIBUTION
            # Top brokers are SELLING to Bottom brokers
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

            # 🟢 ALERT TYPE 2: ACCUMULATION
            # Top brokers are BUYING from Bottom brokers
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

            # 🟡 ALERT TYPE 3: DOMINANT BUYER
            # One single broker controls ≥30% of buying volume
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

        # 🔵 ALERT TYPE 4: WASH TRADE RISK (Market-wide)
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

        # Sort alerts by severity (HIGH first, then MEDIUM, then LOW)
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
        Get data formatted for drawing the broker network diagram.
        
        WHAT YOU GET:
        A "map" showing:
        - Which brokers are connected (nodes/circles)
        - How they trade with each other (edges/arrows)
        - How important each broker is (larger circles = more important)
        - Statistics about the network
        
        WHY THIS EXISTS:
        So the frontend can draw a visual network diagram showing:
        • Broker 123 (big circle) → Broker 456 (medium circle)
        • Broker 456 → Broker 789 (small circle)
        etc.
        
        LIMITATION:
        We only show top {max_nodes} brokers to keep it readable
        (default 50 brokers max, otherwise too cluttered)
        
        EXAMPLE OUTPUT:
        {
            "nodes": [
                {
                    "id": "123",
                    "label": "Broker 123",
                    "composite_score": 85.5,
                    "size": 45  ← For drawing circle diameter
                },
                ...
            ],
            "edges": [
                {
                    "source": "123",
                    "target": "456", 
                    "weight": 5000  ← how much they traded
                }
            ],
            "stats": {
                "total_brokers": 1200,
                "displayed_brokers": 50
            }
        }

        Args:
            max_nodes: Show at most this many brokers (default 50)
            max_edges: Show at most this many connections (default 200)

        Returns:
            Dict ready to pass to a graph visualization library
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
        Get complete intelligence file on ONE specific broker.
        
        WHAT YOU GET:
        A detailed profile showing:
        
        ┌─ IMPORTANCE SCORES ──────────────────┐
        │ - PageRank (who trades with them?)   │
        │ - Betweenness (bridge role?)         │
        │ - Eigenvector (power circle member?) │
        │ - Composite (overall rating)         │
        └──────────────────────────────────────┘
        
        ┌─ ACTIVITY ───────────────────────────┐
        │ - Total bought vs sold               │
        │ - Net direction (buyer or seller)    │
        │ - Number of unique stocks traded     │
        │ - Number of transactions             │
        └──────────────────────────────────────┘
        
        ┌─ RELATIONSHIPS ──────────────────────┐
        │ - Top 5 counterparties (who they    │
        │   trade with most)                   │
        │ - Favorite stocks to buy             │
        │ - Favorite stocks to sell            │
        └──────────────────────────────────────┘
        
        EXAMPLE OUTPUT FOR BROKER 123:
        {
            "broker_id": "123",
            "composite_score": 67.8,
            "pagerank_score": 70.5,
            "total_bought": 100000,
            "total_sold": 80000,
            "net_quantity": 20000,
            "net_direction": "NET_BUYER",
            "top_bought_from": {
                "456": 25000,  ← Bought 25000 from Broker 456
                "789": 15000   ← Bought 15000 from Broker 789
            },
            "stocks_bought": {
                "NABIL": 50000,
                "AHL": 30000
            }
        }
        
        USE CASES:
        - "Who is this broker? What's their style?"
        - "Are they a buyer or seller?"
        - "Who do they trade with most?"
        - "What stocks do they specialize in?"

        Args:
            broker_id: Broker ID to look up (string or number)

        Returns:
            Complete profile dict, or error message if broker not found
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
    ONE-COMMAND analysis of all broker activity.
    
    WHAT THIS DOES:
    Runs the ENTIRE analysis in one go if you don't want to 
    call individual methods.
    
    EQUIVALENT TO:
    analyzer = BrokerNetworkAnalyzer(df)
    leaderboard = analyzer.get_market_maker_leaderboard()
    alerts = analyzer.generate_market_alerts()
    wash_trades = analyzer.detect_wash_trades()
    graph = analyzer.get_network_graph_data()
    
    EXAMPLE USAGE:
    ```
    import pandas as pd
    df = pd.read_csv('floorsheet.csv')
    leaderboard, graph_data, alerts, wash_trades = run_network_analysis(df)
    ```
    
    WHAT YOU GET BACK:
    1. leaderboard: Top 15 brokers ranked by importance
    2. graph_data: Network visualization data  
    3. alerts: All market alerts (DISTRIBUTION, ACCUMULATION, etc)
    4. wash_trades: Suspected wash trade pairs

    Args:
        df: Raw transaction DataFrame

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

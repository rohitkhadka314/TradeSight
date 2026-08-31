"""
RESEARCH PAPER METRICS GENERATOR
Analyzes broker network and generates comprehensive statistics for the paper
"""

import pandas as pd
import numpy as np
import networkx as nx
from pathlib import Path
import json
from collections import defaultdict
import logging

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


class ResearchMetricsGenerator:
    """Generate comprehensive metrics for research paper from floorsheet data"""
    
    def __init__(self, csv_path):
        """Initialize with floorsheet CSV"""
        self.csv_path = csv_path
        self.df = None
        self.G = None
        self.G_undirected = None
        self.metrics = {}
        
    def load_data(self):
        """Load and validate floorsheet data"""
        try:
            self.df = pd.read_csv(self.csv_path)
            logger.info(f"✓ Loaded {len(self.df):,} transactions")
            
            # Data quality checks
            required_cols = ['buyer', 'seller', 'symbol', 'quantity', 'rate', 'amount']
            missing = [col for col in required_cols if col not in self.df.columns]
            if missing:
                logger.warning(f"⚠ Missing columns: {missing}")
                
            return True
        except Exception as e:
            logger.error(f"✗ Failed to load data: {e}")
            return False
    
    def build_network(self):
        """Build directed and undirected broker networks"""
        logger.info("Building broker networks...")
        
        # Normalize broker IDs
        self.df['buyer'] = self.df['buyer'].astype(str)
        self.df['seller'] = self.df['seller'].astype(str)
        
        # Aggregate trades by buyer-seller pair
        edge_data = self.df.groupby(['buyer', 'seller']).agg(
            total_quantity=('quantity', 'sum'),
            total_amount=('amount', 'sum'),
            num_transactions=('transaction_no', 'count')
        ).reset_index()
        
        # Build directed graph
        self.G = nx.DiGraph()
        for _, row in edge_data.iterrows():
            self.G.add_edge(
                row['buyer'],
                row['seller'],
                weight=row['total_quantity'],
                amount=row['total_amount'],
                transactions=row['num_transactions']
            )
        
        # Build undirected graph
        self.G_undirected = self.G.to_undirected(as_view=False)
        for u, v in self.G_undirected.edges():
            self.G_undirected[u][v]['weight'] = (
                self.G[u][v]['weight'] if self.G.has_edge(u, v) else 0
            ) + (
                self.G[v][u]['weight'] if self.G.has_edge(v, u) else 0
            )
        
        logger.info(f"✓ Network built: {len(self.G.nodes())} brokers, {len(self.G.edges())} edges")
        return True
    
    def calculate_network_properties(self):
        """Calculate fundamental network statistics"""
        logger.info("Calculating network properties...")
        
        props = {
            'num_brokers': len(self.G.nodes()),
            'num_edges': len(self.G.edges()),
            'num_undirected_edges': len(self.G_undirected.edges()),
            'density': nx.density(self.G),
            'density_undirected': nx.density(self.G_undirected),
        }
        
        # Connected components
        if nx.is_strongly_connected(self.G):
            props['num_strongly_connected_components'] = 1
            props['largest_strongly_connected_component'] = len(self.G.nodes())
        else:
            sccs = list(nx.strongly_connected_components(self.G))
            props['num_strongly_connected_components'] = len(sccs)
            props['largest_strongly_connected_component'] = len(max(sccs, key=len))
        
        # Weakly connected components
        wccs = list(nx.weakly_connected_components(self.G))
        props['num_weakly_connected_components'] = len(wccs)
        
        # Average degrees
        props['avg_in_degree'] = np.mean([d for _, d in self.G.in_degree()])
        props['avg_out_degree'] = np.mean([d for _, d in self.G.out_degree()])
        props['avg_degree_undirected'] = np.mean([d for _, d in self.G_undirected.degree()])
        
        # Degree distribution
        in_degrees = [d for _, d in self.G.in_degree()]
        out_degrees = [d for _, d in self.G.out_degree()]
        props['max_in_degree'] = max(in_degrees)
        props['max_out_degree'] = max(out_degrees)
        props['std_in_degree'] = np.std(in_degrees)
        props['std_out_degree'] = np.std(out_degrees)
        
        self.metrics['network_properties'] = props
        logger.info("✓ Network properties calculated")
        return props
    
    def calculate_centrality_measures(self):
        """Calculate PageRank, Betweenness, and Eigenvector centrality"""
        logger.info("Calculating centrality measures (this may take a moment)...")
        
        # PageRank (directed graph)
        pagerank = nx.pagerank(self.G, weight='weight')
        
        # Betweenness (directed graph)
        betweenness = nx.betweenness_centrality(self.G, weight='weight')
        
        # Eigenvector (undirected graph)
        try:
            eigenvector = nx.eigenvector_centrality(self.G_undirected, weight='weight', max_iter=1000)
        except:
            logger.warning("⚠ Eigenvector centrality failed to converge, using approximation")
            eigenvector = nx.eigenvector_centrality_numpy(self.G_undirected, weight='weight')
        
        # Normalize to 0-100 scale
        pr_normalized = {k: v*100 for k, v in pagerank.items()}
        bt_normalized = {k: v*100 for k, v in betweenness.items()}
        ev_normalized = {k: v*100 for k, v in eigenvector.items()}
        
        # Composite score (45% PR + 35% BT + 20% EV)
        composite = {}
        for broker in self.G.nodes():
            composite[broker] = (
                0.45 * pr_normalized.get(broker, 0) +
                0.35 * bt_normalized.get(broker, 0) +
                0.20 * ev_normalized.get(broker, 0)
            )
        
        self.metrics['centrality'] = {
            'pagerank': pr_normalized,
            'betweenness': bt_normalized,
            'eigenvector': ev_normalized,
            'composite': composite
        }
        
        logger.info("✓ Centrality measures calculated")
        return self.metrics['centrality']
    
    def get_top_brokers(self, n=15):
        """Get top N brokers by composite score"""
        composite = self.metrics['centrality']['composite']
        top_brokers = sorted(composite.items(), key=lambda x: x[1], reverse=True)[:n]
        
        results = []
        for rank, (broker_id, score) in enumerate(top_brokers, 1):
            broker_data = {
                'rank': rank,
                'broker_id': broker_id,
                'composite_score': round(score, 2),
                'pagerank': round(self.metrics['centrality']['pagerank'].get(broker_id, 0), 2),
                'betweenness': round(self.metrics['centrality']['betweenness'].get(broker_id, 0), 2),
                'eigenvector': round(self.metrics['centrality']['eigenvector'].get(broker_id, 0), 2),
            }
            
            # Add broker activity stats
            buys = self.df[self.df['buyer'] == broker_id]
            sells = self.df[self.df['seller'] == broker_id]
            
            broker_data['total_volume_bought'] = buys['quantity'].sum()
            broker_data['total_volume_sold'] = sells['quantity'].sum()
            broker_data['net_position'] = broker_data['total_volume_bought'] - broker_data['total_volume_sold']
            broker_data['num_transactions'] = len(buys) + len(sells)
            broker_data['unique_stocks'] = len(set(list(buys['symbol'].unique()) + list(sells['symbol'].unique())))
            
            results.append(broker_data)
        
        self.metrics['top_brokers'] = results
        return results
    
    def calculate_trading_volume_stats(self):
        """Calculate trading volume statistics"""
        logger.info("Calculating trading volume statistics...")
        
        stats = {
            'total_transactions': len(self.df),
            'total_quantity_traded': int(self.df['quantity'].sum()),
            'total_amount_traded': float(self.df['amount'].sum()),
            'avg_transaction_size': float(self.df['quantity'].mean()),
            'std_transaction_size': float(self.df['quantity'].std()),
            'max_transaction_size': int(self.df['quantity'].max()),
            'min_transaction_size': int(self.df['quantity'].min()),
            'median_transaction_size': float(self.df['quantity'].median()),
            'num_unique_stocks': len(self.df['symbol'].unique()),
            'num_unique_brokers': len(set(list(self.df['buyer'].unique()) + list(self.df['seller'].unique()))),
        }
        
        self.metrics['trading_volume'] = stats
        logger.info("✓ Trading volume statistics calculated")
        return stats
    
    def detect_wash_trades(self, min_circular_length=3, max_circular_length=5):
        """Detect potential wash trade patterns (circular trades)"""
        logger.info("Detecting wash trade patterns...")
        
        wash_trades = []
        
        # Find cycles in the network
        try:
            for cycle in nx.simple_cycles(self.G, length_bound=max_circular_length):
                if len(cycle) >= min_circular_length:
                    # Calculate total quantity in cycle
                    total_qty = 0
                    for i in range(len(cycle)):
                        u, v = cycle[i], cycle[(i+1) % len(cycle)]
                        if self.G.has_edge(u, v):
                            total_qty += self.G[u][v]['weight']
                    
                    if total_qty > 0:
                        wash_trades.append({
                            'cycle': cycle,
                            'length': len(cycle),
                            'total_quantity': int(total_qty),
                            'suspicious_score': min(100, len(cycle) * 10)  # Heuristic scoring
                        })
        except Exception as e:
            logger.warning(f"⚠ Could not detect all cycles: {e}")
        
        # Sort by suspicious score
        wash_trades = sorted(wash_trades, key=lambda x: x['suspicious_score'], reverse=True)[:20]
        
        self.metrics['wash_trades'] = wash_trades
        logger.info(f"✓ Found {len(wash_trades)} potential wash trade patterns")
        return wash_trades
    
    def calculate_smart_money_patterns(self):
        """Detect accumulation and distribution patterns"""
        logger.info("Detecting smart money patterns...")
        
        patterns = {
            'accumulation': [],
            'distribution': []
        }
        
        # Analyze broker behavior
        for broker in self.G.nodes():
            buys = self.df[self.df['buyer'] == broker]['quantity'].sum()
            sells = self.df[self.df['seller'] == broker]['quantity'].sum()
            
            if buys > sells and buys > 0:
                accumulation_ratio = buys / (buys + sells) if (buys + sells) > 0 else 0
                patterns['accumulation'].append({
                    'broker_id': broker,
                    'buy_volume': int(buys),
                    'sell_volume': int(sells),
                    'accumulation_ratio': round(accumulation_ratio, 3),
                    'net_buying_pressure': int(buys - sells)
                })
            elif sells > buys and sells > 0:
                distribution_ratio = sells / (buys + sells) if (buys + sells) > 0 else 0
                patterns['distribution'].append({
                    'broker_id': broker,
                    'buy_volume': int(buys),
                    'sell_volume': int(sells),
                    'distribution_ratio': round(distribution_ratio, 3),
                    'net_selling_pressure': int(sells - buys)
                })
        
        # Sort by volume
        patterns['accumulation'] = sorted(patterns['accumulation'], key=lambda x: x['net_buying_pressure'], reverse=True)[:10]
        patterns['distribution'] = sorted(patterns['distribution'], key=lambda x: x['net_selling_pressure'], reverse=True)[:10]
        
        self.metrics['smart_money'] = patterns
        logger.info(f"✓ Found {len(patterns['accumulation'])} accumulators and {len(patterns['distribution'])} distributors")
        return patterns
    
    def generate_report(self):
        """Generate comprehensive metrics report"""
        logger.info("\n" + "="*80)
        logger.info("BROKER NETWORK ANALYSIS - METRICS REPORT")
        logger.info("="*80 + "\n")
        
        print("\n📊 NETWORK PROPERTIES")
        print("-" * 50)
        for key, value in self.metrics['network_properties'].items():
            if isinstance(value, float):
                print(f"  {key}: {value:.4f}")
            else:
                print(f"  {key}: {value:,}" if isinstance(value, int) else f"  {key}: {value}")
        
        print("\n💰 TRADING VOLUME STATISTICS")
        print("-" * 50)
        for key, value in self.metrics['trading_volume'].items():
            if isinstance(value, float):
                print(f"  {key}: {value:,.2f}")
            else:
                print(f"  {key}: {value:,}")
        
        print("\n🏆 TOP 15 BROKERS (by Composite Centrality Score)")
        print("-" * 50)
        print(f"{'Rank':<5} {'Broker ID':<12} {'Composite':<12} {'PageRank':<12} {'Betweenness':<12}")
        print("-" * 50)
        for broker in self.metrics['top_brokers']:
            print(f"{broker['rank']:<5} {broker['broker_id']:<12} {broker['composite_score']:<12.2f} "
                  f"{broker['pagerank']:<12.2f} {broker['betweenness']:<12.2f}")
        
        print("\n⚠️  WASH TRADE PATTERNS (Top 10)")
        print("-" * 50)
        for i, wt in enumerate(self.metrics['wash_trades'][:10], 1):
            print(f"  {i}. Cycle: {' → '.join(wt['cycle'] + [wt['cycle'][0]])} | "
                  f"Qty: {wt['total_quantity']:,} | Suspicion: {wt['suspicious_score']}")
        
        print("\n📈 SMART MONEY PATTERNS")
        print("-" * 50)
        print(f"  Top Accumulators: {len(self.metrics['smart_money']['accumulation'])} identified")
        for broker in self.metrics['smart_money']['accumulation'][:5]:
            print(f"    - Broker {broker['broker_id']}: {broker['net_buying_pressure']:,} net buying")
        
        print(f"\n  Top Distributors: {len(self.metrics['smart_money']['distribution'])} identified")
        for broker in self.metrics['smart_money']['distribution'][:5]:
            print(f"    - Broker {broker['broker_id']}: {broker['net_selling_pressure']:,} net selling")
        
        logger.info("\n" + "="*80 + "\n")
    
    def save_metrics_to_json(self, output_path):
        """Save all metrics to JSON file"""
        try:
            # Convert numpy types to native Python for JSON serialization
            metrics_serializable = json.loads(json.dumps(self.metrics, default=str))
            
            with open(output_path, 'w') as f:
                json.dump(metrics_serializable, f, indent=2)
            
            logger.info(f"✓ Metrics saved to {output_path}")
            return True
        except Exception as e:
            logger.error(f"✗ Failed to save metrics: {e}")
            return False
    
    def run_full_analysis(self, csv_path, output_json=None):
        """Run complete analysis pipeline"""
        if not self.load_data():
            return False
        
        if not self.build_network():
            return False
        
        self.calculate_network_properties()
        self.calculate_centrality_measures()
        self.get_top_brokers(n=15)
        self.calculate_trading_volume_stats()
        self.detect_wash_trades()
        self.calculate_smart_money_patterns()
        
        self.generate_report()
        
        if output_json:
            self.save_metrics_to_json(output_json)
        
        return self.metrics


if __name__ == "__main__":
    # Load floorsheet data
    csv_path = Path("backend/data/floorsheet_data_2026-08-27_17-15-42.csv")
    
    if not csv_path.exists():
        csv_path = Path("floorsheet_data.csv")
    
    if not csv_path.exists():
        print(f"✗ Floorsheet data not found. Please ensure it exists at {csv_path}")
        exit(1)
    
    # Run analysis
    generator = ResearchMetricsGenerator(str(csv_path))
    metrics = generator.run_full_analysis(
        str(csv_path),
        output_json="research_metrics.json"
    )

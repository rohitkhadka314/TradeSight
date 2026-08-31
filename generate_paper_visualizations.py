"""
RESEARCH PAPER VISUALIZATIONS GENERATOR
Creates publication-quality charts and graphs for the paper
"""

import pandas as pd
import numpy as np
import matplotlib.pyplot as plt
import seaborn as sns
import networkx as nx
import json
from pathlib import Path

# Set publication-quality parameters
plt.style.use('seaborn-v0_8-darkgrid')
sns.set_palette("husl")
plt.rcParams['figure.figsize'] = (12, 8)
plt.rcParams['font.size'] = 11
plt.rcParams['lines.linewidth'] = 2.5

class ResearchPaperVisualizer:
    """Generate publication-quality visualizations for research paper"""
    
    def __init__(self, metrics_json_path, floorsheet_csv_path):
        """Initialize with metrics and data"""
        self.metrics_path = metrics_json_path
        self.csv_path = floorsheet_csv_path
        
        # Load metrics
        with open(metrics_json_path, 'r') as f:
            self.metrics = json.load(f)
        
        # Load data
        self.df = pd.read_csv(floorsheet_csv_path)
        self.df['buyer'] = self.df['buyer'].astype(str)
        self.df['seller'] = self.df['seller'].astype(str)
        
        self.figures = {}
    
    def figure_1_network_graph(self):
        """Figure 1: Broker Network Graph (Top 30 brokers)"""
        print("Creating Figure 1: Network Graph...")
        
        # Get top 30 brokers
        top_brokers = {br['broker_id'] for br in self.metrics['top_brokers'][:30]}
        
        # Build subgraph
        G = nx.DiGraph()
        df_filtered = self.df[
            (self.df['buyer'].isin(top_brokers)) & 
            (self.df['seller'].isin(top_brokers))
        ]
        
        edge_data = df_filtered.groupby(['buyer', 'seller']).agg(
            total_quantity=('quantity', 'sum')
        ).reset_index()
        
        for _, row in edge_data.iterrows():
            G.add_edge(row['buyer'], row['seller'], weight=row['total_quantity'])
        
        # Add centrality sizes
        composite = {br['broker_id']: br['composite_score'] 
                     for br in self.metrics['top_brokers']}
        node_sizes = [composite.get(node, 5) * 100 for node in G.nodes()]
        
        # Layout
        pos = nx.spring_layout(G, k=0.5, iterations=50, seed=42)
        
        fig, ax = plt.subplots(figsize=(14, 10))
        
        # Draw edges
        for edge in G.edges():
            if G[edge[0]][edge[1]]['weight'] > 100000:
                nx.draw_networkx_edges(G, pos, [edge], ax=ax, 
                                      width=2, alpha=0.6, 
                                      edge_color='red', arrows=True)
            else:
                nx.draw_networkx_edges(G, pos, [edge], ax=ax,
                                      width=0.5, alpha=0.3,
                                      edge_color='gray', arrows=True)
        
        # Draw nodes
        nx.draw_networkx_nodes(G, pos, node_size=node_sizes, 
                               node_color=list(composite.values()), 
                               cmap='YlOrRd', ax=ax, alpha=0.9)
        
        # Draw labels
        nx.draw_networkx_labels(G, pos, font_size=8, ax=ax)
        
        ax.set_title('Broker Trading Network\n(Top 30 Brokers by Composite Score)', 
                     fontsize=14, fontweight='bold', pad=20)
        ax.axis('off')
        
        # Add colorbar
        sm = plt.cm.ScalarMappable(cmap='YlOrRd', 
                                   norm=plt.Normalize(vmin=min(composite.values()),
                                                     vmax=max(composite.values())))
        sm.set_array([])
        cbar = plt.colorbar(sm, ax=ax, fraction=0.046, pad=0.04)
        cbar.set_label('Composite Centrality Score', fontsize=11)
        
        plt.tight_layout()
        plt.savefig('Figure_1_Network_Graph.png', dpi=300, bbox_inches='tight')
        print("✓ Figure 1 saved")
        plt.close()
    
    def figure_2_centrality_leaderboard(self):
        """Figure 2: Top 15 Brokers Centrality Comparison"""
        print("Creating Figure 2: Centrality Leaderboard...")
        
        top_15 = self.metrics['top_brokers'][:15]
        
        brokers = [br['broker_id'] for br in top_15]
        pagerank = [br['pagerank'] for br in top_15]
        betweenness = [br['betweenness'] for br in top_15]
        eigenvector = [br['eigenvector'] for br in top_15]
        
        x = np.arange(len(brokers))
        width = 0.25
        
        fig, ax = plt.subplots(figsize=(14, 6))
        
        ax.bar(x - width, pagerank, width, label='PageRank (45%)', alpha=0.8)
        ax.bar(x, betweenness, width, label='Betweenness (35%)', alpha=0.8)
        ax.bar(x + width, eigenvector, width, label='Eigenvector (20%)', alpha=0.8)
        
        ax.set_xlabel('Broker ID', fontsize=12, fontweight='bold')
        ax.set_ylabel('Centrality Score (0-100)', fontsize=12, fontweight='bold')
        ax.set_title('Top 15 Brokers: Centrality Measures Comparison', 
                     fontsize=14, fontweight='bold')
        ax.set_xticks(x)
        ax.set_xticklabels(brokers)
        ax.legend(fontsize=11, loc='upper right')
        ax.grid(axis='y', alpha=0.3)
        
        plt.tight_layout()
        plt.savefig('Figure_2_Centrality_Leaderboard.png', dpi=300, bbox_inches='tight')
        print("✓ Figure 2 saved")
        plt.close()
    
    def figure_3_degree_distribution(self):
        """Figure 3: In-Degree and Out-Degree Distribution"""
        print("Creating Figure 3: Degree Distribution...")
        
        # Calculate degrees
        in_degrees = self.df.groupby('seller').size()
        out_degrees = self.df.groupby('buyer').size()
        
        fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(14, 5))
        
        # In-degree
        ax1.hist(in_degrees, bins=20, alpha=0.7, color='skyblue', edgecolor='black')
        ax1.set_xlabel('In-Degree (Number of Buyers)', fontsize=11, fontweight='bold')
        ax1.set_ylabel('Frequency', fontsize=11, fontweight='bold')
        ax1.set_title('In-Degree Distribution\n(Who are selling TO each broker)', 
                      fontsize=12, fontweight='bold')
        ax1.axvline(in_degrees.mean(), color='red', linestyle='--', linewidth=2, 
                    label=f'Mean: {in_degrees.mean():.1f}')
        ax1.legend()
        ax1.grid(alpha=0.3)
        
        # Out-degree
        ax2.hist(out_degrees, bins=20, alpha=0.7, color='lightcoral', edgecolor='black')
        ax2.set_xlabel('Out-Degree (Number of Sellers)', fontsize=11, fontweight='bold')
        ax2.set_ylabel('Frequency', fontsize=11, fontweight='bold')
        ax2.set_title('Out-Degree Distribution\n(Who each broker is buying FROM)', 
                      fontsize=12, fontweight='bold')
        ax2.axvline(out_degrees.mean(), color='red', linestyle='--', linewidth=2,
                    label=f'Mean: {out_degrees.mean():.1f}')
        ax2.legend()
        ax2.grid(alpha=0.3)
        
        plt.tight_layout()
        plt.savefig('Figure_3_Degree_Distribution.png', dpi=300, bbox_inches='tight')
        print("✓ Figure 3 saved")
        plt.close()
    
    def figure_4_trading_volume_distribution(self):
        """Figure 4: Trading Volume Distribution (Log Scale)"""
        print("Creating Figure 4: Trading Volume Distribution...")
        
        volumes = self.df.groupby(['buyer', 'seller']).agg(
            total_quantity=('quantity', 'sum')
        )['total_quantity'].values
        
        fig, ax = plt.subplots(figsize=(12, 6))
        
        ax.hist(np.log10(volumes), bins=30, alpha=0.7, color='green', edgecolor='black')
        ax.set_xlabel('Trading Volume (log10 scale)', fontsize=12, fontweight='bold')
        ax.set_ylabel('Frequency', fontsize=12, fontweight='bold')
        ax.set_title('Distribution of Trading Volumes Between Broker Pairs\n(Power-Law Pattern)', 
                     fontsize=13, fontweight='bold')
        
        # Add statistics
        stats_text = f"""Mean Volume: {np.mean(volumes):,.0f}
Median Volume: {np.median(volumes):,.0f}
Max Volume: {np.max(volumes):,.0f}
Min Volume: {np.min(volumes):,.0f}
Std Dev: {np.std(volumes):,.0f}"""
        
        ax.text(0.98, 0.97, stats_text, transform=ax.transAxes,
                fontsize=10, verticalalignment='top', horizontalalignment='right',
                bbox=dict(boxstyle='round', facecolor='wheat', alpha=0.5))
        
        ax.grid(alpha=0.3)
        plt.tight_layout()
        plt.savefig('Figure_4_Volume_Distribution.png', dpi=300, bbox_inches='tight')
        print("✓ Figure 4 saved")
        plt.close()
    
    def figure_5_accumulation_vs_distribution(self):
        """Figure 5: Top Accumulators vs Distributors"""
        print("Creating Figure 5: Accumulation vs Distribution...")
        
        accumulators = self.metrics['smart_money']['accumulation'][:10]
        distributors = self.metrics['smart_money']['distribution'][:10]
        
        fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(14, 6))
        
        # Accumulators
        brokers_acc = [str(a['broker_id']) for a in accumulators]
        net_buying = [a['net_buying_pressure'] for a in accumulators]
        
        ax1.barh(brokers_acc, net_buying, color='green', alpha=0.7, edgecolor='black')
        ax1.set_xlabel('Net Buying Pressure (shares)', fontsize=11, fontweight='bold')
        ax1.set_ylabel('Broker ID', fontsize=11, fontweight='bold')
        ax1.set_title('Top 10 Accumulators\n(Smart Money Buying Signals)', 
                      fontsize=12, fontweight='bold')
        ax1.grid(axis='x', alpha=0.3)
        
        # Distributors
        brokers_dist = [str(d['broker_id']) for d in distributors]
        net_selling = [d['net_selling_pressure'] for d in distributors]
        
        ax2.barh(brokers_dist, net_selling, color='red', alpha=0.7, edgecolor='black')
        ax2.set_xlabel('Net Selling Pressure (shares)', fontsize=11, fontweight='bold')
        ax2.set_ylabel('Broker ID', fontsize=11, fontweight='bold')
        ax2.set_title('Top 10 Distributors\n(Smart Money Selling Signals)', 
                      fontsize=12, fontweight='bold')
        ax2.grid(axis='x', alpha=0.3)
        
        plt.tight_layout()
        plt.savefig('Figure_5_Accumulation_Distribution.png', dpi=300, bbox_inches='tight')
        print("✓ Figure 5 saved")
        plt.close()
    
    def figure_6_wash_trade_patterns(self):
        """Figure 6: Wash Trade Cycle Visualization"""
        print("Creating Figure 6: Wash Trade Patterns...")
        
        wash_trades = self.metrics['wash_trades'][:5]
        
        fig, axes = plt.subplots(2, 3, figsize=(15, 8))
        axes = axes.flatten()
        
        for idx, (ax, wt) in enumerate(zip(axes, wash_trades)):
            cycle = wt['cycle'] + [wt['cycle'][0]]  # Close the cycle
            
            # Create circular layout
            n = len(wt['cycle'])
            angles = np.linspace(0, 2*np.pi, n, endpoint=False)
            x = np.cos(angles)
            y = np.sin(angles)
            
            # Draw cycle
            G = nx.DiGraph()
            for i in range(len(wt['cycle'])):
                G.add_edge(wt['cycle'][i], wt['cycle'][(i+1) % len(wt['cycle'])])
            
            pos = {wt['cycle'][i]: (x[i], y[i]) for i in range(len(wt['cycle']))}
            
            # Draw
            nx.draw_networkx_nodes(G, pos, ax=ax, node_color='orange', 
                                  node_size=1500, alpha=0.9)
            nx.draw_networkx_labels(G, pos, ax=ax, font_size=9, font_weight='bold')
            nx.draw_networkx_edges(G, pos, ax=ax, edge_color='red', arrows=True,
                                  arrowsize=20, width=2, connectionstyle='arc3,rad=0.1')
            
            ax.set_title(f"Pattern {idx+1}\nVolume: {wt['total_quantity']:,} shares", 
                        fontsize=10, fontweight='bold')
            ax.axis('off')
        
        # Hide the 6th subplot
        axes[-1].axis('off')
        
        fig.suptitle('Top 5 Suspected Wash Trade Patterns (5-Broker Cycles)', 
                     fontsize=14, fontweight='bold', y=0.98)
        
        plt.tight_layout()
        plt.savefig('Figure_6_Wash_Trades.png', dpi=300, bbox_inches='tight')
        print("✓ Figure 6 saved")
        plt.close()
    
    def figure_7_stock_trading_frequency(self):
        """Figure 7: Most Traded Stocks"""
        print("Creating Figure 7: Stock Trading Frequency...")
        
        stock_counts = self.df['symbol'].value_counts().head(15)
        
        fig, ax = plt.subplots(figsize=(12, 6))
        
        ax.barh(stock_counts.index, stock_counts.values, color='steelblue', 
                alpha=0.8, edgecolor='black')
        ax.set_xlabel('Number of Transactions', fontsize=12, fontweight='bold')
        ax.set_ylabel('Stock Symbol', fontsize=12, fontweight='bold')
        ax.set_title('Top 15 Most Traded Stocks (by Transaction Count)', 
                     fontsize=13, fontweight='bold')
        ax.grid(axis='x', alpha=0.3)
        
        # Add value labels
        for i, v in enumerate(stock_counts.values):
            ax.text(v + 50, i, str(v), va='center', fontweight='bold')
        
        plt.tight_layout()
        plt.savefig('Figure_7_Stock_Frequency.png', dpi=300, bbox_inches='tight')
        print("✓ Figure 7 saved")
        plt.close()
    
    def figure_8_broker_activity_matrix(self):
        """Figure 8: Broker Activity Heatmap (Top 20 Brokers)"""
        print("Creating Figure 8: Broker Activity Matrix...")
        
        # Get top 20 brokers
        top_20 = set([br['broker_id'] for br in self.metrics['top_brokers'][:20]])
        
        df_filtered = self.df[
            (self.df['buyer'].isin(top_20)) & 
            (self.df['seller'].isin(top_20))
        ]
        
        # Create matrix
        brokers = sorted(list(top_20), key=lambda x: int(x))
        matrix = pd.DataFrame(0, index=brokers, columns=brokers)
        
        for _, row in df_filtered.iterrows():
            matrix.loc[row['seller'], row['buyer']] += row['quantity']
        
        # Log scale for better visualization
        matrix_log = np.log10(matrix + 1)
        
        fig, ax = plt.subplots(figsize=(12, 10))
        
        sns.heatmap(matrix_log, cmap='YlOrRd', ax=ax, cbar_kws={'label': 'Volume (log10 scale)'})
        ax.set_xlabel('Buyer Broker ID', fontsize=12, fontweight='bold')
        ax.set_ylabel('Seller Broker ID', fontsize=12, fontweight='bold')
        ax.set_title('Broker-to-Broker Trading Volume Matrix\n(Top 20 Brokers)', 
                     fontsize=13, fontweight='bold')
        
        plt.tight_layout()
        plt.savefig('Figure_8_Broker_Matrix.png', dpi=300, bbox_inches='tight')
        print("✓ Figure 8 saved")
        plt.close()
    
    def figure_9_centrality_correlation(self):
        """Figure 9: Correlation Between Centrality Measures"""
        print("Creating Figure 9: Centrality Correlation...")
        
        pr = self.metrics['centrality']['pagerank']
        bt = self.metrics['centrality']['betweenness']
        ev = self.metrics['centrality']['eigenvector']
        
        data = pd.DataFrame({
            'PageRank': pr,
            'Betweenness': bt,
            'Eigenvector': ev
        })
        
        corr = data.corr()
        
        fig, ax = plt.subplots(figsize=(8, 7))
        
        sns.heatmap(corr, annot=True, fmt='.2f', cmap='coolwarm', center=0,
                    square=True, ax=ax, cbar_kws={'label': 'Correlation'},
                    vmin=-1, vmax=1)
        
        ax.set_title('Correlation Matrix: Centrality Measures', 
                     fontsize=13, fontweight='bold', pad=20)
        
        # Add correlation values in text
        corr_text = f"""PageRank vs Betweenness: r = {corr.loc['PageRank', 'Betweenness']:.3f}
PageRank vs Eigenvector: r = {corr.loc['PageRank', 'Eigenvector']:.3f}
Betweenness vs Eigenvector: r = {corr.loc['Betweenness', 'Eigenvector']:.3f}"""
        
        ax.text(0.5, -0.25, corr_text, transform=ax.transAxes,
                fontsize=10, ha='center', bbox=dict(boxstyle='round', 
                facecolor='lightyellow', alpha=0.8))
        
        plt.tight_layout()
        plt.savefig('Figure_9_Centrality_Correlation.png', dpi=300, bbox_inches='tight')
        print("✓ Figure 9 saved")
        plt.close()
    
    def figure_10_network_metrics_summary(self):
        """Figure 10: Network Metrics Summary Dashboard"""
        print("Creating Figure 10: Network Metrics Summary...")
        
        fig = plt.figure(figsize=(14, 10))
        gs = fig.add_gridspec(3, 3, hspace=0.3, wspace=0.3)
        
        metrics = self.metrics['network_properties']
        
        # Density
        ax1 = fig.add_subplot(gs[0, 0])
        ax1.text(0.5, 0.7, f"{metrics['density']:.4f}", ha='center', va='center',
                fontsize=24, fontweight='bold', transform=ax1.transAxes)
        ax1.text(0.5, 0.2, 'Network Density', ha='center', va='center',
                fontsize=11, transform=ax1.transAxes)
        ax1.axis('off')
        
        # Brokers
        ax2 = fig.add_subplot(gs[0, 1])
        ax2.text(0.5, 0.7, f"{metrics['num_brokers']}", ha='center', va='center',
                fontsize=24, fontweight='bold', transform=ax2.transAxes)
        ax2.text(0.5, 0.2, 'Total Brokers', ha='center', va='center',
                fontsize=11, transform=ax2.transAxes)
        ax2.axis('off')
        
        # Edges
        ax3 = fig.add_subplot(gs[0, 2])
        ax3.text(0.5, 0.7, f"{metrics['num_edges']}", ha='center', va='center',
                fontsize=24, fontweight='bold', transform=ax3.transAxes)
        ax3.text(0.5, 0.2, 'Trading Relationships', ha='center', va='center',
                fontsize=11, transform=ax3.transAxes)
        ax3.axis('off')
        
        # Avg Degree
        ax4 = fig.add_subplot(gs[1, 0])
        ax4.text(0.5, 0.7, f"{metrics['avg_degree_undirected']:.2f}", ha='center', va='center',
                fontsize=24, fontweight='bold', transform=ax4.transAxes)
        ax4.text(0.5, 0.2, 'Avg Connections/Broker', ha='center', va='center',
                fontsize=11, transform=ax4.transAxes)
        ax4.axis('off')
        
        # Clustering
        ax5 = fig.add_subplot(gs[1, 1])
        scc_text = f"{metrics['largest_strongly_connected_component']}\n({metrics['largest_strongly_connected_component']/metrics['num_brokers']*100:.0f}%)"
        ax5.text(0.5, 0.7, scc_text, ha='center', va='center',
                fontsize=20, fontweight='bold', transform=ax5.transAxes)
        ax5.text(0.5, 0.05, 'Largest Connected Component', ha='center', va='center',
                fontsize=10, transform=ax5.transAxes)
        ax5.axis('off')
        
        # Components
        ax6 = fig.add_subplot(gs[1, 2])
        ax6.text(0.5, 0.7, f"{metrics['num_strongly_connected_components']}", ha='center', va='center',
                fontsize=24, fontweight='bold', transform=ax6.transAxes)
        ax6.text(0.5, 0.2, 'Strongly Connected Components', ha='center', va='center',
                fontsize=10, transform=ax6.transAxes)
        ax6.axis('off')
        
        # Trading volume stats
        ax7 = fig.add_subplot(gs[2, :])
        vol_stats = self.metrics['trading_volume']
        
        stats_text = f"""Total Transactions: {vol_stats['total_transactions']:,}  |  Total Volume: {vol_stats['total_quantity_traded']:,} shares
Total Value: NPR {vol_stats['total_amount_traded']/1e9:.2f}B  |  Avg Transaction: {vol_stats['avg_transaction_size']:.0f} shares
Unique Stocks: {vol_stats['num_unique_stocks']}  |  Unique Brokers: {vol_stats['num_unique_brokers']}"""
        
        ax7.text(0.5, 0.5, stats_text, ha='center', va='center',
                fontsize=11, transform=ax7.transAxes, family='monospace',
                bbox=dict(boxstyle='round', facecolor='lightyellow', alpha=0.8))
        ax7.axis('off')
        
        fig.suptitle('Network Analysis: Summary Metrics', 
                     fontsize=15, fontweight='bold', y=0.98)
        
        plt.savefig('Figure_10_Metrics_Summary.png', dpi=300, bbox_inches='tight')
        print("✓ Figure 10 saved")
        plt.close()
    
    def generate_all_figures(self):
        """Generate all figures"""
        print("\n" + "="*60)
        print("GENERATING PUBLICATION-QUALITY FIGURES")
        print("="*60 + "\n")
        
        try:
            self.figure_1_network_graph()
            self.figure_2_centrality_leaderboard()
            self.figure_3_degree_distribution()
            self.figure_4_trading_volume_distribution()
            self.figure_5_accumulation_vs_distribution()
            self.figure_6_wash_trade_patterns()
            self.figure_7_stock_trading_frequency()
            self.figure_8_broker_activity_matrix()
            self.figure_9_centrality_correlation()
            self.figure_10_network_metrics_summary()
            
            print("\n" + "="*60)
            print("✓ ALL FIGURES GENERATED SUCCESSFULLY")
            print("="*60)
            print("\nGenerated files:")
            print("  - Figure_1_Network_Graph.png")
            print("  - Figure_2_Centrality_Leaderboard.png")
            print("  - Figure_3_Degree_Distribution.png")
            print("  - Figure_4_Volume_Distribution.png")
            print("  - Figure_5_Accumulation_Distribution.png")
            print("  - Figure_6_Wash_Trades.png")
            print("  - Figure_7_Stock_Frequency.png")
            print("  - Figure_8_Broker_Matrix.png")
            print("  - Figure_9_Centrality_Correlation.png")
            print("  - Figure_10_Metrics_Summary.png")
            print("\nNext: Import these figures into your paper!")
            
        except Exception as e:
            print(f"\n✗ Error generating figures: {e}")
            raise


if __name__ == "__main__":
    # Load metrics and generate figures
    metrics_path = Path("research_metrics.json")
    csv_path = Path("backend/data/floorsheet_data_2026-08-27_17-15-42.csv")
    
    if not csv_path.exists():
        csv_path = Path("floorsheet_data.csv")
    
    if not metrics_path.exists():
        print(f"✗ Metrics file not found at {metrics_path}")
        print("Run: python generate_research_metrics.py first")
        exit(1)
    
    visualizer = ResearchPaperVisualizer(str(metrics_path), str(csv_path))
    visualizer.generate_all_figures()

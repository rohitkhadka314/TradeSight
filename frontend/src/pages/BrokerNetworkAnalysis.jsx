import React, { useEffect, useState, useMemo } from 'react';
import { 
  Network, AlertTriangle, ShieldAlert, BarChart3, TrendingUp, Activity, 
  RefreshCcw, AlertCircle, Eye, ArrowRightLeft
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  ReactFlow,
  Controls,
  Background,
  useNodesState,
  useEdgesState,
  MarkerType,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useSubscription } from '../SubscriptionContext';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000';

export default function BrokerNetworkAnalysis({ token, onLogout }) {
  const navigate = useNavigate();
  const { user: userProfile } = useSubscription();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Data states
  const [leaderboard, setLeaderboard] = useState([]);
  const [stats, setStats] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [washTrades, setWashTrades] = useState([]);

  // Graph states
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);

  // Fetch all broker network data
  const fetchNetworkData = async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const headers = { Authorization: `Bearer ${token}` };

      // Endpoints
      const [overviewRes, graphRes, alertsRes, washRes] = await Promise.all([
        fetch(`${API_BASE}/broker-network/overview`, { headers }),
        fetch(`${API_BASE}/broker-network/graph?max_nodes=40`, { headers }),
        fetch(`${API_BASE}/broker-network/alerts`, { headers }),
        fetch(`${API_BASE}/broker-network/wash-trades`, { headers }),
      ]);

      if (!overviewRes.ok || !graphRes.ok) throw new Error("Failed to fetch broker data");

      const overview = await overviewRes.json();
      const graphData = await graphRes.json();
      const alertsData = alertsRes.ok ? await alertsRes.json() : { alerts: [] };
      const washData = washRes.ok ? await washRes.json() : { wash_trades: [] };

      setLeaderboard(overview.leaderboard || []);
      setStats(overview.market_stats || null);
      setAlerts(alertsData.alerts || []);
      setWashTrades(washData.wash_trades || []);

      // Format Graph Data for React Flow
      if (graphData.graph) {
        const layoutNodes = graphData.graph.nodes.map((node, i) => {
          // Calculate circle layout
          const isTopTier = i < 5;
          const radius = isTopTier ? 100 : 300 + (Math.random() * 100);
          const angle = (i / graphData.graph.nodes.length) * 2 * Math.PI;
          
          return {
            id: node.id.toString(),
            position: { 
              x: 400 + radius * Math.cos(angle), 
              y: 300 + radius * Math.sin(angle) 
            },
            data: { 
              label: (
                <div className="flex flex-col items-center">
                  <span className="font-bold text-xs">{node.id}</span>
                  <span className="text-[8px] opacity-70">
                    {node.net_direction === 'NET_BUYER' ? 'BUYER' : 
                     node.net_direction === 'NET_SELLER' ? 'SELLER' : 'NEUTRAL'}
                  </span>
                </div>
              ) 
            },
            style: {
              background: node.net_direction === 'NET_BUYER' ? '#1c1c24' : '#1c1c24',
              color: node.net_direction === 'NET_BUYER' ? '#1cd4a8' : '#ff4d4d',
              border: `2px solid ${node.net_direction === 'NET_BUYER' ? '#1cd4a8' : '#ff4d4d'}`,
              borderRadius: '50%',
              width: Math.max(40, node.size),
              height: Math.max(40, node.size),
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              boxShadow: isTopTier ? '0 0 15px rgba(28, 212, 168, 0.4)' : 'none',
            }
          };
        });

        const layoutEdges = graphData.graph.edges.map((edge, i) => ({
          id: `e-${edge.source}-${edge.target}-${i}`,
          source: edge.source.toString(),
          target: edge.target.toString(),
          animated: true,
          style: { strokeWidth: Math.max(1, (edge.weight / 10000)) },
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: '#1cd4a850',
          },
          stroke: '#1cd4a850',
        }));

        setNodes(layoutNodes);
        setEdges(layoutEdges);
      }

    } catch (err) {
      console.error(err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNetworkData();
  }, [token]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0a0a0f] via-[#0f0f15] to-[#0a0a0f] text-white">
      {/* ===== HEADER SECTION ===== */}
      <div className="border-b border-[#1f1f24] bg-[#0a0a0f]/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-gradient-to-br from-[#1cd4a8] to-[#15a67e] rounded-lg flex items-center justify-center shadow-lg shadow-[#1cd4a8]/20">
              <Network className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold bg-gradient-to-r from-[#1cd4a8] to-[#15e6b1] bg-clip-text text-transparent">
                Broker Network Topology
              </h1>
              <p className="text-xs text-gray-400">Market Microstructure Analysis</p>
            </div>
          </div>
          <div className="flex items-center space-x-4">
             <button
              onClick={() => navigate('/forecast')}
              className="bg-[#0f0f12] border border-[#1f1f24] hover:border-[#1cd4a8]/50 px-4 py-2 rounded-lg text-gray-300 hover:text-[#1cd4a8] text-sm font-medium transition-all"
            >
              Back to Forecast
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-8">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20">
             <Activity className="w-12 h-12 text-[#1cd4a8] animate-spin mb-4" />
             <p className="text-gray-400">Mapping Institutional Broker Network...</p>
          </div>
        ) : error ? (
          <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-6 text-center text-red-400">
            <AlertCircle className="w-8 h-8 mx-auto mb-2" />
            <p>{error}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* LEFT COLUMN: Graph & Market Makers */}
            <div className="lg:col-span-2 space-y-6">
              
              {/* Network Graph */}
              <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-6 h-[600px] flex flex-col">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-xl font-bold text-white flex items-center">
                    <Activity className="w-5 h-5 mr-2 text-[#1cd4a8]" />
                    Live Topology Map
                  </h3>
                  <div className="flex items-center space-x-3 text-xs">
                    <span className="flex items-center"><span className="w-2 h-2 rounded-full bg-[#1cd4a8] mr-1"></span> Net Buyer</span>
                    <span className="flex items-center"><span className="w-2 h-2 rounded-full bg-red-400 mr-1"></span> Net Seller</span>
                  </div>
                </div>
                <div className="flex-1 border border-[#1f1f24] rounded-lg bg-[#0a0a0f] overflow-hidden">
                  <ReactFlow
                    nodes={nodes}
                    edges={edges}
                    onNodesChange={onNodesChange}
                    onEdgesChange={onEdgesChange}
                    fitView
                    attributionPosition="bottom-right"
                  >
                    <Background color="#1c1c24" gap={16} />
                    <Controls className="fill-white bg-[#0f0f12] border-[#1f1f24]" />
                  </ReactFlow>
                </div>
              </div>

              {/* Market Maker Leaderboard */}
              <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-6">
                <h3 className="text-xl font-bold text-white mb-4 flex items-center">
                  <BarChart3 className="w-5 h-5 mr-2 text-[#1cd4a8]" />
                  Market Maker Centrality (Top 10)
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm text-gray-400">
                    <thead className="bg-[#1c1c24] text-xs uppercase font-medium">
                      <tr>
                        <th className="px-4 py-3 rounded-tl-lg">Broker</th>
                        <th className="px-4 py-3 text-right">Composite Score</th>
                        <th className="px-4 py-3 text-right">PageRank</th>
                        <th className="px-4 py-3 text-right">Net Qty</th>
                        <th className="px-4 py-3 text-right rounded-tr-lg">Role</th>
                      </tr>
                    </thead>
                    <tbody>
                      {leaderboard.slice(0, 10).map((b, idx) => (
                        <tr key={b.broker_id} className="border-b border-[#1f1f24] hover:bg-[#1a1a24] transition-colors">
                          <td className="px-4 py-3 font-bold text-white flex items-center">
                            <span className="text-gray-600 mr-3 w-4">{idx + 1}.</span>
                            {b.broker_id}
                          </td>
                          <td className="px-4 py-3 text-right font-medium text-[#1cd4a8]">{b.composite_score}</td>
                          <td className="px-4 py-3 text-right">{b.pagerank_score}</td>
                          <td className="px-4 py-3 text-right">{b.net_quantity.toLocaleString()}</td>
                          <td className={`px-4 py-3 text-right font-bold ${
                            b.net_direction === 'NET_BUYER' ? 'text-[#1cd4a8]' : 
                            b.net_direction === 'NET_SELLER' ? 'text-red-400' : 'text-gray-400'
                          }`}>
                            {b.net_direction.replace('NET_', '')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

            </div>

            {/* RIGHT COLUMN: Alerts & Wash Trades */}
            <div className="space-y-6">
              
              {/* Wash Trades */}
              <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-6">
                <h3 className="text-xl font-bold text-white mb-4 flex items-center">
                  <RefreshCcw className="w-5 h-5 mr-2 text-yellow-400" />
                  Suspected Wash Trades
                </h3>
                {washTrades.length > 0 ? (
                  <div className="space-y-3">
                    {washTrades.slice(0, 5).map((wt, i) => (
                      <div key={i} className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4">
                        <div className="flex justify-between items-center mb-2">
                          <div className="flex items-center text-white font-bold">
                            <span className="w-8 h-8 rounded bg-gray-800 flex items-center justify-center mr-2">{wt.broker_a}</span>
                            <ArrowRightLeft className="w-4 h-4 mx-2 text-gray-500" />
                            <span className="w-8 h-8 rounded bg-gray-800 flex items-center justify-center ml-2">{wt.broker_b}</span>
                          </div>
                          <span className={`text-xs px-2 py-1 rounded font-bold ${
                            wt.wash_trade_risk === 'HIGH' ? 'bg-red-500/20 text-red-500' : 'bg-yellow-500/20 text-yellow-500'
                          }`}>
                            {wt.wash_trade_risk} RISK
                          </span>
                        </div>
                        <div className="flex justify-between text-xs text-gray-400 mt-3 pt-3 border-t border-[#1f1f24]">
                          <span>Symmetry: <strong className="text-white">{wt.symmetry_pct}%</strong></span>
                          <span>Vol: {wt.total_suspect_volume.toLocaleString()}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-400 text-sm italic">No wash trade risks detected today.</p>
                )}
              </div>

              {/* Actionable Intelligence / Alerts */}
              <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-6">
                <h3 className="text-xl font-bold text-white mb-4 flex items-center">
                  <Eye className="w-5 h-5 mr-2 text-[#1cd4a8]" />
                  Smart Money Alerts
                </h3>
                {alerts.length > 0 ? (
                  <div className="space-y-3 h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                    {alerts.map((alert, i) => (
                      <div key={i} className={`p-4 rounded-lg border flex items-start space-x-3 ${
                        alert.type === 'DISTRIBUTION' ? 'bg-red-500/5 border-red-500/20 text-red-200' : 
                        alert.type === 'ACCUMULATION' ? 'bg-[#1cd4a8]/5 border-[#1cd4a8]/20 text-[#1cd4a8]' :
                        'bg-yellow-500/5 border-yellow-500/20 text-yellow-200'
                      }`}>
                        {alert.type === 'DISTRIBUTION' ? <TrendingUp className="w-5 h-5 shrink-0 rotate-180 text-red-400 mt-1" /> :
                         alert.type === 'ACCUMULATION' ? <TrendingUp className="w-5 h-5 shrink-0 text-[#1cd4a8] mt-1" /> :
                         <AlertTriangle className="w-5 h-5 shrink-0 text-yellow-400 mt-1" />}
                        
                        <div>
                          <div className="flex items-center space-x-2">
                            <h4 className="font-bold text-sm tracking-wide">{alert.type.replace('_', ' ')}</h4>
                            <span className="text-xs px-2 py-0.5 rounded-full bg-black/40 font-mono">
                              {alert.symbol}
                            </span>
                          </div>
                          <p className="text-xs mt-1 mb-2 opacity-90">{alert.message}</p>
                          <p className="text-[11px] font-medium opacity-70 italic border-t border-white/10 pt-2">
                            Action: {alert.action}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-400 text-sm italic">No significant smart money activity detected.</p>
                )}
              </div>

            </div>
          </div>
        )}
      </div>
    </div>
  );
}

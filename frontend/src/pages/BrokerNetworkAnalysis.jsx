import React, { useEffect, useState, useMemo } from 'react';
import { 
  Network, AlertTriangle, ShieldAlert, BarChart3, TrendingUp, Activity, 
  RefreshCcw, AlertCircle, Eye, ArrowRightLeft, HelpCircle, Info, BookOpen, Lightbulb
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

// Tooltip Component for explanations
const Tooltip = ({ text, children, position = 'top' }) => {
  const [show, setShow] = useState(false);
  
  return (
    <div className="relative inline-block group">
      <div
        onMouseEnter={() => setShow(true)}
        onMouseLeave={() => setShow(false)}
        className="cursor-help"
      >
        {children}
      </div>
      {show && (
        <div className={`absolute z-50 ${
          position === 'top' ? 'bottom-full mb-2' : 'top-full mt-2'
        } left-1/2 transform -translate-x-1/2 bg-gray-900 text-white text-xs rounded-lg p-3 w-56 border border-gray-700 shadow-lg`}>
          <p>{text}</p>
          <div className={`absolute ${
            position === 'top' ? 'top-full' : 'bottom-full'
          } left-1/2 transform -translate-x-1/2 border-4 ${
            position === 'top' 
              ? 'border-t-gray-900 border-x-transparent border-b-transparent' 
              : 'border-b-gray-900 border-x-transparent border-t-transparent'
          }`}></div>
        </div>
      )}
    </div>
  );
};

// Learning Info Panel
const LearningPanel = ({ onClose }) => (
  <div className="bg-gradient-to-br from-blue-500/10 to-cyan-500/10 border border-blue-500/30 rounded-xl p-6 mb-6">
    <div className="flex items-start justify-between mb-4">
      <div className="flex items-center space-x-3">
        <div className="w-10 h-10 bg-blue-500/20 rounded-lg flex items-center justify-center">
          <Lightbulb className="w-5 h-5 text-blue-400" />
        </div>
        <div>
          <h3 className="text-lg font-bold text-blue-200">What is Broker Network Analysis?</h3>
          <p className="text-xs text-blue-300/80">Learn how to interpret the market insights</p>
        </div>
      </div>
      <button onClick={onClose} className="text-blue-300 hover:text-blue-200 transition-colors">×</button>
    </div>
    
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="bg-black/20 rounded-lg p-4 border border-blue-500/20">
        <h4 className="font-bold text-blue-200 mb-2 flex items-center text-sm">
          <span className="w-4 h-4 bg-gradient-to-r from-blue-400 to-cyan-400 rounded-full mr-2"></span>
          🎯 Top Brokers (Leaderboard)
        </h4>
        <p className="text-xs text-gray-300 mb-2">
          Ranked by how much they control the market. <strong>NET_BUYER</strong> means they bought more than they sold. <strong>NET_SELLER</strong> means they sold more than they bought.
        </p>
        <p className="text-xs text-blue-300 font-mono">💡 Tip: High-ranked brokers are "smart money" - watch their moves!</p>
      </div>

      <div className="bg-black/20 rounded-lg p-4 border border-blue-500/20">
        <h4 className="font-bold text-blue-200 mb-2 flex items-center text-sm">
          <span className="w-4 h-4 bg-green-400 rounded-full mr-2"></span>
          ↗️ ACCUMULATION Alert
        </h4>
        <p className="text-xs text-gray-300 mb-2">
          Smart money is BUYING from retail traders. This often happens before prices rise.
        </p>
        <p className="text-xs text-green-300 font-mono">💡 Tip: Watch for break-outs after accumulation!</p>
      </div>

      <div className="bg-black/20 rounded-lg p-4 border border-blue-500/20">
        <h4 className="font-bold text-blue-200 mb-2 flex items-center text-sm">
          <span className="w-4 h-4 bg-red-400 rounded-full mr-2"></span>
          ↘️ DISTRIBUTION Alert
        </h4>
        <p className="text-xs text-gray-300 mb-2">
          Smart money is SELLING to retail traders. Prices may fall after distribution.
        </p>
        <p className="text-xs text-red-300 font-mono">💡 Tip: Be cautious about buying during distribution!</p>
      </div>

      <div className="bg-black/20 rounded-lg p-4 border border-blue-500/20">
        <h4 className="font-bold text-blue-200 mb-2 flex items-center text-sm">
          <span className="w-4 h-4 bg-yellow-400 rounded-full mr-2"></span>
          🔄 Wash Trades
        </h4>
        <p className="text-xs text-gray-300 mb-2">
          Two brokers trading circularly (back and forth). May indicate market manipulation.
        </p>
        <p className="text-xs text-yellow-300 font-mono">💡 Tip: Don't chase volume spikes from wash trades!</p>
      </div>
    </div>
  </div>
);

export default function BrokerNetworkAnalysis({ token, onLogout }) {
  const navigate = useNavigate();
  const { user: userProfile } = useSubscription();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showLearning, setShowLearning] = useState(true);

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
                Broker Network Analysis
              </h1>
              <p className="text-xs text-gray-400">Identify smart money moves and market manipulation</p>
            </div>
          </div>
          <div className="flex items-center space-x-4">
            <Tooltip text="Learn how to interpret broker scores, alerts, and what they mean for your trading strategy">
              <button
                onClick={() => setShowLearning(!showLearning)}
                className="bg-blue-500/10 border border-blue-500/30 hover:border-blue-500/60 px-4 py-2 rounded-lg text-blue-300 hover:text-blue-200 text-sm font-medium transition-all flex items-center space-x-2"
              >
                <Lightbulb className="w-4 h-4" />
                <span>Learn</span>
              </button>
            </Tooltip>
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
        {showLearning && (
          <LearningPanel onClose={() => setShowLearning(false)} />
        )}
        
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20">
             <Activity className="w-12 h-12 text-[#1cd4a8] animate-spin mb-4" />
             <p className="text-gray-400">Analyzing broker network patterns...</p>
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
                  <div>
                    <h3 className="text-xl font-bold text-white flex items-center">
                      <Activity className="w-5 h-5 mr-2 text-[#1cd4a8]" />
                      Broker Network Map
                      <Tooltip text="Visual representation of how brokers trade with each other. Larger circles = more important brokers. Green = buying, Red = selling">
                        <HelpCircle className="w-4 h-4 ml-2 text-gray-500 hover:text-gray-300 cursor-help" />
                      </Tooltip>
                    </h3>
                    <p className="text-xs text-gray-500 mt-1">Arrows show trading relationships • Circle size = importance</p>
                  </div>
                  <div className="flex items-center space-x-4 text-xs">
                    <span className="flex items-center">
                      <span className="w-3 h-3 rounded-full bg-[#1cd4a8] mr-2"></span> 
                      <span className="text-gray-300">Buyer</span>
                    </span>
                    <span className="flex items-center">
                      <span className="w-3 h-3 rounded-full bg-red-400 mr-2"></span> 
                      <span className="text-gray-300">Seller</span>
                    </span>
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
                  Top Brokers (Market Leaders)
                  <Tooltip text="These are the most important brokers in the market. They have the most influence on prices and trading patterns. Watch what they buy and sell!">
                    <HelpCircle className="w-4 h-4 ml-2 text-gray-500 hover:text-gray-300 cursor-help" />
                  </Tooltip>
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm text-gray-400">
                    <thead className="bg-[#1c1c24] text-xs uppercase font-medium">
                      <tr>
                        <th className="px-4 py-3 rounded-tl-lg">Broker</th>
                        <th className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end space-x-1">
                            <span>Score</span>
                            <Tooltip text="Composite Score: Combined importance rating from 0-100. Higher = more control over the market">
                              <HelpCircle className="w-3 h-3 text-gray-500 hover:text-gray-300" />
                            </Tooltip>
                          </div>
                        </th>
                        <th className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end space-x-1">
                            <span>PageRank</span>
                            <Tooltip text="How many other brokers trade with this broker? Higher = more 'famous' in the market">
                              <HelpCircle className="w-3 h-3 text-gray-500 hover:text-gray-300" />
                            </Tooltip>
                          </div>
                        </th>
                        <th className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end space-x-1">
                            <span>Net Position</span>
                            <Tooltip text="Positive = bought more than sold (accumulating). Negative = sold more than bought (distributing)">
                              <HelpCircle className="w-3 h-3 text-gray-500 hover:text-gray-300" />
                            </Tooltip>
                          </div>
                        </th>
                        <th className="px-4 py-3 text-right rounded-tr-lg">
                          <div className="flex items-center justify-end space-x-1">
                            <span>Type</span>
                            <Tooltip text="NET_BUYER: Buying more than selling. NET_SELLER: Selling more than buying.">
                              <HelpCircle className="w-3 h-3 text-gray-500 hover:text-gray-300" />
                            </Tooltip>
                          </div>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {leaderboard.slice(0, 10).map((b, idx) => (
                        <tr key={b.broker_id} className="border-b border-[#1f1f24] hover:bg-[#1a1a24] transition-colors">
                          <td className="px-4 py-3 font-bold text-white flex items-center">
                            <span className={`text-xs px-2 py-1 rounded-full w-6 h-6 flex items-center justify-center font-bold ${
                              idx < 3 ? 'bg-yellow-500/20 text-yellow-300' : 'text-gray-600'
                            }`}>{idx + 1}</span>
                            <span className="ml-2">{b.broker_id}</span>
                          </td>
                          <td className="px-4 py-3 text-right font-bold text-[#1cd4a8] text-lg">{b.composite_score}</td>
                          <td className="px-4 py-3 text-right font-medium text-gray-300">{b.pagerank_score}</td>
                          <td className="px-4 py-3 text-right font-medium">{b.net_quantity.toLocaleString()}</td>
                          <td className={`px-4 py-3 text-right font-bold ${
                            b.net_direction === 'NET_BUYER' ? 'text-[#1cd4a8] bg-[#1cd4a8]/5' : 
                            b.net_direction === 'NET_SELLER' ? 'text-red-400 bg-red-500/5' : 'text-gray-400'
                          } rounded`}>
                            {b.net_direction.replace('NET_', '')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="text-xs text-gray-500 mt-4 italic">🏆 Rank 1-3 have highest influence • Watch their trades for market direction</p>
              </div>

            </div>

            {/* RIGHT COLUMN: Alerts & Wash Trades */}
            <div className="space-y-6">
              
              {/* Wash Trades */}
              <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-6">
                <h3 className="text-xl font-bold text-white mb-4 flex items-center">
                  <RefreshCcw className="w-5 h-5 mr-2 text-yellow-400" />
                  🚨 Wash Trades (Market Manipulation)
                  <Tooltip text="Two brokers trading back-and-forth with similar volumes. May indicate fake volume to manipulate the market.">
                    <HelpCircle className="w-4 h-4 ml-2 text-gray-500 hover:text-gray-300 cursor-help" />
                  </Tooltip>
                </h3>
                {washTrades.length > 0 ? (
                  <div className="space-y-3">
                    {washTrades.slice(0, 5).map((wt, i) => (
                      <div key={i} className={`bg-[#0a0a0f] border rounded-lg p-4 ${
                        wt.wash_trade_risk === 'HIGH' 
                          ? 'border-red-500/30 hover:border-red-500/60' 
                          : 'border-yellow-500/30 hover:border-yellow-500/60'
                      } transition-colors`}>
                        <div className="flex justify-between items-center mb-3">
                          <div className="flex items-center text-white font-bold text-sm">
                            <span className="bg-gray-800 px-3 py-1 rounded font-mono">B{wt.broker_a}</span>
                            <ArrowRightLeft className="w-4 h-4 mx-2 text-gray-500" />
                            <span className="bg-gray-800 px-3 py-1 rounded font-mono">B{wt.broker_b}</span>
                          </div>
                          <span className={`text-xs px-3 py-1 rounded font-bold ${
                            wt.wash_trade_risk === 'HIGH' 
                              ? 'bg-red-500/20 text-red-400' 
                              : 'bg-yellow-500/20 text-yellow-400'
                          }`}>
                            {wt.wash_trade_risk} RISK
                          </span>
                        </div>
                        
                        <div className="bg-black/30 rounded p-2 mb-3">
                          <p className="text-xs text-gray-300 mb-2">
                            <span className="font-bold text-white">Symmetry: {wt.symmetry_pct}%</span> 
                            {wt.symmetry_pct >= 90 && ' ⚠️ Nearly perfect circle'}
                            {wt.symmetry_pct >= 80 && wt.symmetry_pct < 90 && ' ⚠️ Very suspicious'}
                            {wt.symmetry_pct >= 60 && wt.symmetry_pct < 80 && ' ℹ️ Somewhat circular'}
                          </p>
                          <div className="grid grid-cols-2 gap-2">
                            <div className="text-[11px] text-gray-400">
                              B{wt.broker_a} → B{wt.broker_b}: <span className="text-white font-bold">{wt.volume_a_to_b.toLocaleString()}</span>
                            </div>
                            <div className="text-[11px] text-gray-400">
                              B{wt.broker_b} → B{wt.broker_a}: <span className="text-white font-bold">{wt.volume_b_to_a.toLocaleString()}</span>
                            </div>
                          </div>
                        </div>
                        
                        <p className="text-[10px] text-gray-500 italic">
                          💡 This pair's total traded: {wt.total_suspect_volume.toLocaleString()} shares
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-400 text-sm italic">✓ No wash trade risks detected today.</p>
                )}
              </div>

              {/* Actionable Intelligence / Alerts */}
              <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-6">
                <h3 className="text-xl font-bold text-white mb-4 flex items-center">
                  <Eye className="w-5 h-5 mr-2 text-[#1cd4a8]" />
                  💡 Smart Money Alerts
                  <Tooltip text="These are trading patterns detected by the AI analyzing smart money (big brokers) buying/selling behavior. Act on these signals to profit!">
                    <HelpCircle className="w-4 h-4 ml-2 text-gray-500 hover:text-gray-300 cursor-help" />
                  </Tooltip>
                </h3>
                {alerts.length > 0 ? (
                  <div className="space-y-3 h-[500px] overflow-y-auto pr-2 custom-scrollbar">
                    {alerts.map((alert, i) => {
                      const getAlertConfig = () => {
                        switch(alert.type) {
                          case 'DISTRIBUTION':
                            return {
                              bg: 'bg-red-500/5',
                              border: 'border-red-500/30',
                              textColor: 'text-red-200',
                              icon: TrendingUp,
                              emoji: '↘️',
                              meaning: 'Smart money is SELLING to retail',
                              recommend: 'CAUTION - Price may fall'
                            };
                          case 'ACCUMULATION':
                            return {
                              bg: 'bg-green-500/5',
                              border: 'border-green-500/30',
                              textColor: 'text-green-200',
                              icon: TrendingUp,
                              emoji: '↗️',
                              meaning: 'Smart money is BUYING from retail',
                              recommend: 'OPPORTUNITY - Price may rise'
                            };
                          case 'DOMINANT_BUYER':
                            return {
                              bg: 'bg-yellow-500/5',
                              border: 'border-yellow-500/30',
                              textColor: 'text-yellow-200',
                              icon: AlertTriangle,
                              emoji: '👑',
                              meaning: 'One broker controls most buying',
                              recommend: 'INVESTIGATE - Coordinated move?'
                            };
                          default:
                            return {
                              bg: 'bg-blue-500/5',
                              border: 'border-blue-500/30',
                              textColor: 'text-blue-200',
                              icon: AlertCircle,
                              emoji: 'ℹ️',
                              meaning: 'Other alert'
                            };
                        }
                      };
                      
                      const config = getAlertConfig();
                      const IconComponent = config.icon;
                      
                      return (
                        <div key={i} className={`p-4 rounded-lg border flex items-start space-x-3 ${config.bg} ${config.border} ${config.textColor} hover:border-opacity-100 transition-all`}>
                          <div className="text-xl mt-1 shrink-0">{config.emoji}</div>
                          
                          <div className="flex-1">
                            <div className="flex items-center space-x-2 mb-2">
                              <h4 className="font-bold text-sm">{alert.type.replace('_', ' ')}</h4>
                              <span className="text-xs px-2 py-1 rounded bg-black/40 font-mono font-bold">
                                {alert.symbol}
                              </span>
                              <span className={`text-xs px-2 py-1 rounded font-bold ${
                                alert.severity === 'HIGH' 
                                  ? 'bg-red-500/20 text-red-300' 
                                  : 'bg-yellow-500/20 text-yellow-300'
                              }`}>
                                {alert.severity}
                              </span>
                            </div>
                            
                            <div className="bg-black/30 rounded p-2 mb-2 border border-white/5">
                              <p className="text-xs font-semibold mb-1">📊 What's happening:</p>
                              <p className="text-xs opacity-90">{alert.message}</p>
                            </div>
                            
                            <div className="bg-black/30 rounded p-2 border border-white/5">
                              <p className="text-xs font-semibold mb-1">💰 What to do:</p>
                              <p className="text-xs opacity-90">{alert.action}</p>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <p className="text-gray-400 text-sm">✓ No significant smart money activity detected today.</p>
                    <p className="text-gray-500 text-xs mt-2">Keep monitoring for opportunities!</p>
                  </div>
                )}
              </div>

            </div>
          </div>
        )}
      </div>
    </div>
  );
}

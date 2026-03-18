import React, { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import {
    ArrowLeft, PieChart, TrendingUp, Activity, Plus, X, BarChart2,
    Target, AlertCircle, Loader2, RefreshCw, Star, Shield
} from 'lucide-react'

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'

// ── Colour helpers ─────────────────────────────────────────────────────────

const BRAND = '#1cd4a8'
const BRAND_DARK = '#15a67e'

function sharpeColor(s) {
    if (s >= 1.5) return '#22c55e'
    if (s >= 0.8) return '#1cd4a8'
    if (s >= 0) return '#eab308'
    return '#ef4444'
}

function corrColor(v) {
    // Red for negative, green for positive correlation
    if (v >= 0.7) return 'rgba(239,68,68,0.80)'
    if (v >= 0.4) return 'rgba(234,179,8,0.70)'
    if (v >= 0.1) return 'rgba(28,212,168,0.35)'
    if (v >= -0.1) return 'rgba(100,116,139,0.30)'
    if (v >= -0.4) return 'rgba(99,102,241,0.45)'
    return 'rgba(99,102,241,0.80)'
}

// ── Efficient Frontier SVG canvas ─────────────────────────────────────────

function EfficientFrontierChart({ portfolios, currentPortfolio, maxSharpe, minVol, tickers }) {
    if (!portfolios || portfolios.length === 0) return null

    const W = 640, H = 380, PAD = { top: 20, right: 20, bottom: 50, left: 55 }
    const chartW = W - PAD.left - PAD.right
    const chartH = H - PAD.top - PAD.bottom

    const vols = portfolios.map(p => p.volatility)
    const rets = portfolios.map(p => p.returns)
    const sharpes = portfolios.map(p => p.sharpe)
    const minV = Math.min(...vols) * 0.95, maxV = Math.max(...vols) * 1.05
    const minR = Math.min(...rets) * (Math.min(...rets) < 0 ? 1.05 : 0.95)
    const maxR = Math.max(...rets) * 1.05

    const toX = v => PAD.left + ((v - minV) / (maxV - minV)) * chartW
    const toY = r => PAD.top + chartH - ((r - minR) / (maxR - minR)) * chartH

    const maxS = Math.max(...sharpes)
    const minS = Math.min(...sharpes)

    // Helper: map sharpe to a colour between blue and green
    function dotColor(s) {
        const t = (s - minS) / (maxS - minS + 1e-9)
        const r = Math.round(28 + (239 - 28) * (1 - t))
        const g = Math.round(212 + (68 - 212) * (1 - t))
        const b = Math.round(168 + (68 - 168) * (1 - t))
        return `rgb(${r},${g},${b})`
    }

    // Grid lines
    const gridY = 5
    const gridX = 5

    const yTicks = Array.from({ length: gridY + 1 }, (_, i) => minR + (maxR - minR) * i / gridY)
    const xTicks = Array.from({ length: gridX + 1 }, (_, i) => minV + (maxV - minV) * i / gridX)

    return (
        <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ fontFamily: 'Inter, sans-serif' }}>
            {/* Background */}
            <rect width={W} height={H} fill="#0a0a0f" rx="12" />

            {/* Grid */}
            {yTicks.map((r, i) => (
                <g key={`gy-${i}`}>
                    <line
                        x1={PAD.left} y1={toY(r)} x2={W - PAD.right} y2={toY(r)}
                        stroke="#1f1f2e" strokeWidth="1"
                    />
                    <text x={PAD.left - 6} y={toY(r) + 4} textAnchor="end"
                        fill="#6b7280" fontSize="9">{r.toFixed(1)}%</text>
                </g>
            ))}
            {xTicks.map((v, i) => (
                <g key={`gx-${i}`}>
                    <line
                        x1={toX(v)} y1={PAD.top} x2={toX(v)} y2={H - PAD.bottom}
                        stroke="#1f1f2e" strokeWidth="1"
                    />
                    <text x={toX(v)} y={H - PAD.bottom + 14} textAnchor="middle"
                        fill="#6b7280" fontSize="9">{v.toFixed(1)}%</text>
                </g>
            ))}

            {/* Axis labels */}
            <text x={W / 2} y={H - 4} textAnchor="middle" fill="#9ca3af" fontSize="11">
                Volatility (Annual %)
            </text>
            <text
                x={12} y={H / 2}
                textAnchor="middle" fill="#9ca3af" fontSize="11"
                transform={`rotate(-90, 12, ${H / 2})`}
            >
                Return (Annual %)
            </text>

            {/* Frontier dots */}
            {portfolios.map((p, i) => (
                <circle
                    key={i}
                    cx={toX(p.volatility)} cy={toY(p.returns)}
                    r="2.5" fill={dotColor(p.sharpe)} opacity="0.65"
                />
            ))}

            {/* Current portfolio */}
            {currentPortfolio && (
                <g>
                    <circle
                        cx={toX(currentPortfolio.annual_volatility)}
                        cy={toY(currentPortfolio.annual_return)}
                        r="7" fill="#6366f1" stroke="#fff" strokeWidth="1.5"
                    />
                    <text
                        x={toX(currentPortfolio.annual_volatility) + 10}
                        y={toY(currentPortfolio.annual_return) - 5}
                        fill="#a5b4fc" fontSize="9" fontWeight="bold"
                    >Your Portfolio</text>
                </g>
            )}

            {/* Max-Sharpe */}
            {maxSharpe && (
                <g>
                    <polygon
                        points={`${toX(maxSharpe.annual_volatility)},${toY(maxSharpe.annual_return) - 9} ${toX(maxSharpe.annual_volatility) - 8},${toY(maxSharpe.annual_return) + 5} ${toX(maxSharpe.annual_volatility) + 8},${toY(maxSharpe.annual_return) + 5}`}
                        fill={BRAND} stroke="#fff" strokeWidth="1.5"
                    />
                    <text
                        x={toX(maxSharpe.annual_volatility) + 10}
                        y={toY(maxSharpe.annual_return) - 5}
                        fill={BRAND} fontSize="9" fontWeight="bold"
                    >Max Sharpe</text>
                </g>
            )}

            {/* Min-Vol */}
            {minVol && (
                <g>
                    <rect
                        x={toX(minVol.annual_volatility) - 6}
                        y={toY(minVol.annual_return) - 6}
                        width={12} height={12}
                        fill="#eab308" stroke="#fff" strokeWidth="1.5"
                        rx="2"
                    />
                    <text
                        x={toX(minVol.annual_volatility) + 10}
                        y={toY(minVol.annual_return) + 4}
                        fill="#eab308" fontSize="9" fontWeight="bold"
                    >Min Vol</text>
                </g>
            )}

            {/* Legend */}
            <g transform={`translate(${W - 130}, 30)`}>
                <rect width={115} height={70} rx="6" fill="#0f0f15" stroke="#1f1f24" />
                <circle cx={14} cy={16} r="4" fill={BRAND} />
                <text x={24} y={20} fill="#d1d5db" fontSize="9">Max Sharpe Portfolio</text>
                <rect x={10} y={30} width={8} height={8} fill="#eab308" rx="1" />
                <text x={24} y={38} fill="#d1d5db" fontSize="9">Min Volatility Portfolio</text>
                <circle cx={14} cy={51} r="5" fill="#6366f1" />
                <text x={24} y={55} fill="#d1d5db" fontSize="9">Your Portfolio</text>
            </g>
        </svg>
    )
}

// ── Correlation Heatmap ───────────────────────────────────────────────────

function CorrelationHeatmap({ correlation }) {
    if (!correlation) return null
    const { tickers, matrix } = correlation
    const n = tickers.length
    const cellSize = Math.min(72, Math.floor(480 / n))

    return (
        <div className="overflow-auto">
            <table className="border-collapse" style={{ fontSize: '12px' }}>
                <thead>
                    <tr>
                        <th className="p-1 text-gray-500 text-xs" style={{ width: cellSize }}></th>
                        {tickers.map(t => (
                            <th key={t}
                                className="text-center text-gray-300 font-semibold pb-2"
                                style={{ width: cellSize, fontSize: '11px' }}
                            >{t}</th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {matrix.map((row, ri) => (
                        <tr key={ri}>
                            <td className="pr-2 text-right text-gray-300 font-semibold"
                                style={{ fontSize: '11px', paddingRight: '8px' }}>
                                {tickers[ri]}
                            </td>
                            {row.map((val, ci) => (
                                <td key={ci}
                                    title={`${tickers[ri]} ↔ ${tickers[ci]}: ${val}`}
                                    style={{
                                        width: cellSize,
                                        height: cellSize,
                                        background: corrColor(val),
                                        border: '1px solid #0a0a0f',
                                        textAlign: 'center',
                                        fontWeight: ri === ci ? 'bold' : 'normal',
                                        color: Math.abs(val) > 0.4 ? '#fff' : '#d1d5db',
                                        cursor: 'default',
                                        transition: 'opacity 0.15s',
                                    }}
                                >
                                    {val.toFixed(2)}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>

            {/* Legend */}
            <div className="flex items-center gap-3 mt-4 text-xs text-gray-400">
                <div className="flex items-center gap-1">
                    <div style={{ width: 14, height: 14, background: 'rgba(99,102,241,0.80)', borderRadius: 2 }} />
                    Strong negative
                </div>
                <div className="flex items-center gap-1">
                    <div style={{ width: 14, height: 14, background: 'rgba(100,116,139,0.30)', borderRadius: 2 }} />
                    Neutral
                </div>
                <div className="flex items-center gap-1">
                    <div style={{ width: 14, height: 14, background: 'rgba(239,68,68,0.80)', borderRadius: 2 }} />
                    Strong positive
                </div>
            </div>
        </div>
    )
}

// ── Weight badge ──────────────────────────────────────────────────────────

function WeightBadge({ ticker, pct }) {
    const hue = (parseInt(ticker.charCodeAt(0)) * 47) % 360
    return (
        <div className="flex items-center justify-between px-3 py-1.5 rounded-lg"
            style={{ background: `hsla(${hue},55%,45%,0.15)`, border: `1px solid hsla(${hue},55%,45%,0.3)` }}>
            <span className="text-sm font-semibold" style={{ color: `hsl(${hue},70%,70%)` }}>{ticker}</span>
            <span className="text-sm text-white">{(pct * 100).toFixed(1)}%</span>
        </div>
    )
}

// ── Main Page ─────────────────────────────────────────────────────────────

export default function Portfolio({ token }) {
    const navigate = useNavigate()
    const [availTickers, setAvailTickers] = useState([])
    const [selectedTickers, setSelectedTickers] = useState([])
    const [customWeights, setCustomWeights] = useState({})
    const [useEqualWeight, setUseEqualWeight] = useState(true)
    const [activeTab, setActiveTab] = useState('builder')  // builder | frontier | correlation
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [result, setResult] = useState(null)

    // Load available tickers
    useEffect(() => {
        if (!token) return
        fetch(`${API_BASE}/portfolio/tickers`, { headers: { Authorization: `Bearer ${token}` } })
            .then(r => r.json())
            .then(d => setAvailTickers(d.tickers || []))
            .catch(() => { })
    }, [token])

    const addTicker = (t) => {
        if (!t || selectedTickers.includes(t)) return
        const next = [...selectedTickers, t]
        setSelectedTickers(next)
        setCustomWeights(prev => ({ ...prev, [t]: parseFloat((1 / next.length).toFixed(2)) }))
    }

    const removeTicker = (t) => {
        const next = selectedTickers.filter(x => x !== t)
        setSelectedTickers(next)
        setCustomWeights(prev => { const c = { ...prev }; delete c[t]; return c })
    }

    const totalWeight = Object.values(customWeights).reduce((a, b) => a + b, 0)

    const analyse = async () => {
        if (selectedTickers.length < 2) { setError('Select at least 2 stocks.'); return }
        setError('')
        setLoading(true)
        try {
            const body = {
                tickers: selectedTickers,
                num_portfolios: 3000,
                weights: useEqualWeight ? null : customWeights,
            }
            const res = await fetch(`${API_BASE}/portfolio/analyse`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
            })
            const data = await res.json()
            if (!res.ok) throw new Error(data.detail || 'Analysis failed')
            setResult(data)
            setActiveTab('builder')
        } catch (e) {
            setError(e.message)
        } finally {
            setLoading(false)
        }
    }

    const TABS = [
        { id: 'builder', label: 'Portfolio', icon: PieChart },
        { id: 'frontier', label: 'Efficient Frontier', icon: Target },
        { id: 'correlation', label: 'Correlations', icon: BarChart2 },
    ]

    return (
        <div className="min-h-screen text-white" style={{ background: 'linear-gradient(135deg, #0a0a0f 0%, #0f0f15 50%, #0a0a0f 100%)' }}>

            {/* ── Header ── */}
            <div style={{ borderBottom: '1px solid #1f1f24', background: 'rgba(10,10,15,0.85)', backdropFilter: 'blur(12px)' }}
                className="sticky top-0 z-50">
                <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <button onClick={() => navigate('/forecast')}
                            className="p-2 rounded-lg transition-all hover:bg-white/5">
                            <ArrowLeft className="w-5 h-5" />
                        </button>
                        <div className="w-10 h-10 rounded-lg flex items-center justify-center shadow-lg"
                            style={{ background: `linear-gradient(135deg, ${BRAND}, ${BRAND_DARK})`, boxShadow: `0 0 20px ${BRAND}40` }}>
                            <PieChart className="w-6 h-6 text-white" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold bg-clip-text text-transparent"
                                style={{ backgroundImage: `linear-gradient(90deg, ${BRAND}, #15e6b1)` }}>
                                Portfolio Analysis
                            </h1>
                            <p className="text-xs text-gray-400">Modern Portfolio Theory · Efficient Frontier</p>
                        </div>
                    </div>
                </div>
            </div>

            <div className="max-w-7xl mx-auto px-6 py-8">

                {/* ── Stock Picker ── */}
                <div className="rounded-2xl p-6 mb-6" style={{ background: '#0f0f12', border: '1px solid #1f1f24' }}>
                    <h2 className="text-sm font-semibold text-gray-300 mb-4 uppercase tracking-wider">
                        Build Your Portfolio
                    </h2>
                    <div className="flex flex-wrap gap-3 items-start">
                        {/* Dropdown */}
                        <div className="flex-1 min-w-[200px]">
                            <label className="block text-xs text-gray-500 mb-1">Add Stock</label>
                            <select
                                id="portfolio-ticker-select"
                                className="w-full rounded-lg px-4 py-2.5 text-white focus:outline-none transition-all"
                                style={{ background: '#0a0a0f', border: '1px solid #2a2a34', color: '#fff' }}
                                onChange={e => { if (e.target.value) { addTicker(e.target.value); e.target.value = '' } }}
                                value=""
                            >
                                <option value="">— Select ticker —</option>
                                {availTickers.filter(t => !selectedTickers.includes(t)).map(t => (
                                    <option key={t} value={t}>{t}</option>
                                ))}
                            </select>
                        </div>

                        {/* Selected chips */}
                        <div className="flex flex-wrap gap-2 items-center flex-1">
                            {selectedTickers.map(t => (
                                <span key={t}
                                    className="flex items-center gap-1 px-3 py-1.5 rounded-full text-sm font-semibold"
                                    style={{ background: `${BRAND}20`, border: `1px solid ${BRAND}50`, color: BRAND }}>
                                    {t}
                                    <button onClick={() => removeTicker(t)} className="ml-1 hover:text-red-400 transition-colors">
                                        <X className="w-3 h-3" />
                                    </button>
                                </span>
                            ))}
                            {selectedTickers.length === 0 && (
                                <span className="text-xs text-gray-600 italic">No stocks selected yet…</span>
                            )}
                        </div>
                    </div>

                    {/* Weight mode */}
                    {selectedTickers.length >= 2 && (
                        <div className="mt-4 pt-4" style={{ borderTop: '1px solid #1f1f24' }}>
                            <div className="flex items-center gap-3 mb-3">
                                <button
                                    id="equal-weight-btn"
                                    onClick={() => setUseEqualWeight(true)}
                                    className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all"
                                    style={useEqualWeight
                                        ? { background: `${BRAND}25`, border: `1px solid ${BRAND}60`, color: BRAND }
                                        : { background: '#1a1a1f', border: '1px solid #2a2a34', color: '#9ca3af' }}
                                >Equal Weight</button>
                                <button
                                    id="custom-weight-btn"
                                    onClick={() => setUseEqualWeight(false)}
                                    className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all"
                                    style={!useEqualWeight
                                        ? { background: `${BRAND}25`, border: `1px solid ${BRAND}60`, color: BRAND }
                                        : { background: '#1a1a1f', border: '1px solid #2a2a34', color: '#9ca3af' }}
                                >Custom Weights</button>
                            </div>

                            {!useEqualWeight && (
                                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 mb-3">
                                    {selectedTickers.map(t => (
                                        <div key={t}>
                                            <label className="block text-xs text-gray-500 mb-1">{t}</label>
                                            <input
                                                type="number" min="0" max="1" step="0.01"
                                                value={customWeights[t] ?? 0}
                                                onChange={e => setCustomWeights(prev => ({ ...prev, [t]: parseFloat(e.target.value) || 0 }))}
                                                className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none"
                                                style={{ background: '#0a0a0f', border: '1px solid #2a2a34', color: '#fff' }}
                                            />
                                        </div>
                                    ))}
                                    <div className="flex items-end">
                                        <span className={`text-sm font-bold ${Math.abs(totalWeight - 1) < 0.01 ? 'text-green-400' : 'text-yellow-400'}`}>
                                            Σ = {totalWeight.toFixed(2)}
                                        </span>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Analyse Button */}
                    <div className="mt-4 flex items-center gap-3">
                        <button
                            id="analyse-portfolio-btn"
                            onClick={analyse}
                            disabled={loading || selectedTickers.length < 2}
                            className="px-6 py-2.5 rounded-xl font-semibold text-sm transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2"
                            style={{ background: `linear-gradient(135deg, ${BRAND}, ${BRAND_DARK})`, color: '#0a0a0f' }}
                        >
                            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <TrendingUp className="w-4 h-4" />}
                            {loading ? 'Analysing…' : 'Analyse Portfolio'}
                        </button>
                        {result && (
                            <button onClick={() => { setResult(null); setSelectedTickers([]); setCustomWeights({}) }}
                                className="px-4 py-2.5 rounded-xl text-sm text-gray-400 hover:text-white transition-colors flex items-center gap-2"
                                style={{ background: '#1a1a1f', border: '1px solid #2a2a34' }}>
                                <RefreshCw className="w-4 h-4" />Reset
                            </button>
                        )}
                    </div>
                </div>

                {/* Error */}
                {error && (
                    <div className="flex items-start gap-2 px-4 py-3 rounded-xl mb-6"
                        style={{ background: '#ef444415', border: '1px solid #ef444430', color: '#f87171' }}>
                        <AlertCircle className="w-5 h-5 mt-0.5 flex-shrink-0" />
                        <span>{error}</span>
                    </div>
                )}

                {/* ── Results ── */}
                {result && (
                    <>
                        {/* Tabs */}
                        <div className="flex gap-1 mb-6 p-1 rounded-xl" style={{ background: '#0f0f12', border: '1px solid #1f1f24', width: 'fit-content' }}>
                            {TABS.map(tab => {
                                const Icon = tab.icon
                                const active = activeTab === tab.id
                                return (
                                    <button
                                        key={tab.id}
                                        id={`tab-${tab.id}`}
                                        onClick={() => setActiveTab(tab.id)}
                                        className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all"
                                        style={active
                                            ? { background: `${BRAND}20`, color: BRAND, border: `1px solid ${BRAND}40` }
                                            : { color: '#9ca3af', border: '1px solid transparent' }}
                                    >
                                        <Icon className="w-4 h-4" />{tab.label}
                                    </button>
                                )
                            })}
                        </div>

                        {/* ── TAB: Portfolio Builder Results ── */}
                        {activeTab === 'builder' && (
                            <div className="space-y-6">
                                {/* Current Portfolio Summary */}
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                    {[
                                        { label: 'Annual Return', val: `${result.current_portfolio.annual_return.toFixed(2)}%`, color: result.current_portfolio.annual_return >= 0 ? '#22c55e' : '#ef4444' },
                                        { label: 'Annual Volatility', val: `${result.current_portfolio.annual_volatility.toFixed(2)}%`, color: '#eab308' },
                                        { label: 'Sharpe Ratio', val: result.current_portfolio.sharpe_ratio.toFixed(3), color: sharpeColor(result.current_portfolio.sharpe_ratio) },
                                        { label: 'Sortino Ratio', val: result.current_portfolio.sortino_ratio.toFixed(3), color: sharpeColor(result.current_portfolio.sortino_ratio) },
                                    ].map(m => (
                                        <div key={m.label} className="rounded-xl p-5" style={{ background: '#0f0f12', border: '1px solid #1f1f24' }}>
                                            <p className="text-xs text-gray-500 mb-1 uppercase tracking-wider">{m.label}</p>
                                            <p className="text-3xl font-bold" style={{ color: m.color }}>{m.val}</p>
                                        </div>
                                    ))}
                                </div>

                                {/* Individual stocks */}
                                <div className="rounded-2xl" style={{ background: '#0f0f12', border: '1px solid #1f1f24' }}>
                                    <div className="px-6 py-4" style={{ borderBottom: '1px solid #1f1f24' }}>
                                        <h3 className="text-sm font-semibold text-gray-300 uppercase tracking-wider flex items-center gap-2">
                                            <Activity className="w-4 h-4" style={{ color: BRAND }} />
                                            Individual Stock Metrics
                                        </h3>
                                    </div>
                                    <div className="overflow-auto">
                                        <table className="w-full">
                                            <thead>
                                                <tr style={{ borderBottom: '1px solid #1f1f24' }}>
                                                    {['Stock', 'Weight', 'Annual Return', 'Volatility', 'Sharpe'].map(h => (
                                                        <th key={h} className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">{h}</th>
                                                    ))}
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {result.individual_stocks.map((s, i) => (
                                                    <tr key={s.ticker} style={{ borderBottom: i < result.individual_stocks.length - 1 ? '1px solid #1f1f24' : 'none' }}>
                                                        <td className="px-6 py-4">
                                                            <span className="font-bold" style={{ color: BRAND }}>{s.ticker}</span>
                                                        </td>
                                                        <td className="px-6 py-4 text-gray-300">{(s.weight * 100).toFixed(1)}%</td>
                                                        <td className="px-6 py-4">
                                                            <span style={{ color: s.annual_return >= 0 ? '#22c55e' : '#ef4444' }}>
                                                                {s.annual_return >= 0 ? '+' : ''}{s.annual_return.toFixed(2)}%
                                                            </span>
                                                        </td>
                                                        <td className="px-6 py-4 text-yellow-400">{s.annual_volatility.toFixed(2)}%</td>
                                                        <td className="px-6 py-4">
                                                            <span className="font-semibold" style={{ color: sharpeColor(s.sharpe_ratio) }}>
                                                                {s.sharpe_ratio.toFixed(3)}
                                                            </span>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>

                                {/* Optimal Portfolios */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    {/* Max Sharpe */}
                                    <div className="rounded-2xl p-6" style={{ background: '#0f0f12', border: `1px solid ${BRAND}40` }}>
                                        <div className="flex items-center gap-2 mb-4">
                                            <Star className="w-5 h-5" style={{ color: BRAND }} />
                                            <h3 className="font-bold" style={{ color: BRAND }}>Max Sharpe Portfolio</h3>
                                        </div>
                                        <div className="grid grid-cols-3 gap-3 mb-4">
                                            <div>
                                                <p className="text-xs text-gray-500">Return</p>
                                                <p className="font-bold text-green-400">{result.optimal_portfolios.max_sharpe.annual_return.toFixed(2)}%</p>
                                            </div>
                                            <div>
                                                <p className="text-xs text-gray-500">Volatility</p>
                                                <p className="font-bold text-yellow-400">{result.optimal_portfolios.max_sharpe.annual_volatility.toFixed(2)}%</p>
                                            </div>
                                            <div>
                                                <p className="text-xs text-gray-500">Sharpe</p>
                                                <p className="font-bold" style={{ color: BRAND }}>{result.optimal_portfolios.max_sharpe.sharpe_ratio.toFixed(3)}</p>
                                            </div>
                                        </div>
                                        <div className="space-y-2">
                                            <p className="text-xs text-gray-500 uppercase tracking-wider mb-2">Suggested Weights</p>
                                            {Object.entries(result.optimal_portfolios.max_sharpe.weights).map(([t, w]) => (
                                                <WeightBadge key={t} ticker={t} pct={w} />
                                            ))}
                                        </div>
                                    </div>

                                    {/* Min Volatility */}
                                    <div className="rounded-2xl p-6" style={{ background: '#0f0f12', border: '1px solid #eab30840' }}>
                                        <div className="flex items-center gap-2 mb-4">
                                            <Shield className="w-5 h-5 text-yellow-400" />
                                            <h3 className="font-bold text-yellow-400">Min Volatility Portfolio</h3>
                                        </div>
                                        <div className="grid grid-cols-3 gap-3 mb-4">
                                            <div>
                                                <p className="text-xs text-gray-500">Return</p>
                                                <p className="font-bold text-green-400">{result.optimal_portfolios.min_volatility.annual_return.toFixed(2)}%</p>
                                            </div>
                                            <div>
                                                <p className="text-xs text-gray-500">Volatility</p>
                                                <p className="font-bold text-yellow-400">{result.optimal_portfolios.min_volatility.annual_volatility.toFixed(2)}%</p>
                                            </div>
                                            <div>
                                                <p className="text-xs text-gray-500">Sharpe</p>
                                                <p className="font-bold text-yellow-400">{result.optimal_portfolios.min_volatility.sharpe_ratio.toFixed(3)}</p>
                                            </div>
                                        </div>
                                        <div className="space-y-2">
                                            <p className="text-xs text-gray-500 uppercase tracking-wider mb-2">Suggested Weights</p>
                                            {Object.entries(result.optimal_portfolios.min_volatility.weights).map(([t, w]) => (
                                                <WeightBadge key={t} ticker={t} pct={w} />
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                <p className="text-xs text-gray-600 italic">
                                    Based on {result.data_points} overlapping trading days. Past performance does not guarantee future results.
                                </p>
                            </div>
                        )}

                        {/* ── TAB: Efficient Frontier ── */}
                        {activeTab === 'frontier' && (
                            <div className="rounded-2xl p-6" style={{ background: '#0f0f12', border: '1px solid #1f1f24' }}>
                                <h3 className="text-sm font-semibold text-gray-300 uppercase tracking-wider mb-4 flex items-center gap-2">
                                    <Target className="w-4 h-4" style={{ color: BRAND }} />
                                    Efficient Frontier ({result.efficient_frontier.length} portfolios)
                                </h3>
                                <EfficientFrontierChart
                                    portfolios={result.efficient_frontier}
                                    currentPortfolio={result.current_portfolio}
                                    maxSharpe={result.optimal_portfolios.max_sharpe}
                                    minVol={result.optimal_portfolios.min_volatility}
                                    tickers={result.tickers}
                                />
                                <p className="text-xs text-gray-600 mt-4 italic">
                                    Each dot represents a randomly-simulated portfolio. Colour gradient: blue = low Sharpe → green = high Sharpe.
                                </p>
                            </div>
                        )}

                        {/* ── TAB: Correlation Heatmap ── */}
                        {activeTab === 'correlation' && (
                            <div className="rounded-2xl p-6" style={{ background: '#0f0f12', border: '1px solid #1f1f24' }}>
                                <h3 className="text-sm font-semibold text-gray-300 uppercase tracking-wider mb-2 flex items-center gap-2">
                                    <BarChart2 className="w-4 h-4" style={{ color: BRAND }} />
                                    Return Correlation Matrix
                                </h3>
                                <p className="text-xs text-gray-500 mb-5">
                                    Pairwise Pearson correlation of daily returns. Values near 0 indicate diversification benefit; near 1 indicates high co-movement.
                                </p>
                                <CorrelationHeatmap correlation={result.correlation} />
                            </div>
                        )}
                    </>
                )}

                {/* Empty state */}
                {!result && !loading && (
                    <div className="text-center py-20">
                        <PieChart className="w-14 h-14 mx-auto mb-4 opacity-20" style={{ color: BRAND }} />
                        <p className="text-gray-500 text-lg">Select 2 or more stocks to run a portfolio analysis.</p>
                        <p className="text-gray-600 text-sm mt-2">
                            The Efficient Frontier, Sharpe/Sortino ratios, and correlation heatmap will appear here.
                        </p>
                    </div>
                )}
            </div>
        </div>
    )
}

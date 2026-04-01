import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Activity, TrendingUp, TrendingDown, AlertCircle, ArrowLeft } from 'lucide-react'

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'

export default function RiskAnalysis({ token }) {
    const navigate = useNavigate()
    const [ticker, setTicker] = useState('')
    const [tickers, setTickers] = useState([])
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [riskData, setRiskData] = useState(null)

    useEffect(() => {
        const fetchTickers = async () => {
            try {
                const res = await fetch(`${API_BASE}/forecast/tickers`, {
                    headers: { Authorization: `Bearer ${token}` },
                })
                const data = await res.json()
                const available = data.tickers || []
                setTickers(available)
                if (available.length > 0) setTicker(available[0])
            } catch (err) {
                console.error('Failed to fetch tickers:', err)
            }
        }
        if (token) fetchTickers()
    }, [token])

    const fetchRiskAnalysis = async () => {
        setLoading(true)
        setError('')
        try {
            const res = await fetch(`${API_BASE}/forecast/risk?ticker=${ticker}`, {
                headers: { Authorization: `Bearer ${token}` },
            })
            const data = await res.json()
            if (res.ok) {
                setRiskData(data)
            } else {
                setError(data.detail || 'Failed to fetch risk analysis')
            }
        } catch (err) {
            setError(`Error: ${err.message}`)
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        if (ticker && token) {
            fetchRiskAnalysis()
        }
    }, [ticker, token])

    const getRiskColor = (category) => {
        switch (category) {
            case 'Low': return 'text-green-400 bg-green-500/20 border-green-500/40'
            case 'Medium': return 'text-yellow-400 bg-yellow-500/20 border-yellow-500/40'
            case 'High': return 'text-red-400 bg-red-500/20 border-red-500/40'
            default: return 'text-gray-400 bg-gray-500/20 border-gray-500/40'
        }
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-[#0a0a0f] via-[#0f0f15] to-[#0a0a0f] text-white">
            {/* Header */}
            <div className="border-b border-[#1f1f24] bg-[#0a0a0f]/80 backdrop-blur-sm sticky top-0 z-50">
                <div className="max-w-7xl mx-auto px-6 py-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                            <button
                                onClick={() => navigate('/forecast')}
                                className="p-2 hover:bg-[#1f1f24] rounded-lg transition-all"
                            >
                                <ArrowLeft className="w-5 h-5" />
                            </button>
                            <div className="w-10 h-10 bg-gradient-to-br from-[#1cd4a8] to-[#15a67e] rounded-lg flex items-center justify-center shadow-lg shadow-[#1cd4a8]/20">
                                <Activity className="w-6 h-6 text-white" />
                            </div>
                            <div>
                                <h1 className="text-2xl font-bold bg-gradient-to-r from-[#1cd4a8] to-[#15e6b1] bg-clip-text text-transparent">
                                    Risk Analysis
                                </h1>
                                <p className="text-xs text-gray-400">Volatility-based risk assessment</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Main Content */}
            <div className="max-w-7xl mx-auto px-6 py-8">
                {/* Ticker Selector */}
                <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-6 mb-6">
                    <label className="block text-sm font-medium text-gray-300 mb-2">Select Stock</label>
                    <select
                        value={ticker}
                        onChange={(e) => setTicker(e.target.value)}
                        className="w-full md:w-64 rounded-lg bg-[#0f0f12] border border-[#1f1f24] text-white px-4 py-2.5 focus:border-[#1cd4a8] focus:outline-none focus:ring-2 focus:ring-[#1cd4a8]/20 transition-all"
                    >
                        {tickers.map((t) => (
                            <option key={t} value={t}>{t}</option>
                        ))}
                    </select>
                </div>

                {error && (
                    <div className="bg-red-500/10 border border-red-500/20 text-red-400 px-4 py-3 rounded-lg mb-6 flex items-start">
                        <AlertCircle className="w-5 h-5 mr-2 flex-shrink-0 mt-0.5" />
                        <span>{error}</span>
                    </div>
                )}

                {loading && (
                    <div className="text-center py-12">
                        <Activity className="w-8 h-8 animate-spin mx-auto text-[#1cd4a8]" />
                        <p className="text-gray-400 mt-4">Analyzing risk metrics...</p>
                    </div>
                )}

                {riskData && !loading && (
                    <>
                        {/* Risk Category Card */}
                        <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-8 mb-6 text-center">
                            <h2 className="text-lg text-gray-400 mb-4">Overall Risk Level</h2>
                            <div className={`inline-block px-8 py-4 rounded-xl border-2 ${getRiskColor(riskData.risk_category)}`}>
                                <p className="text-4xl font-bold">{riskData.risk_category}</p>
                                <p className="text-sm mt-2 opacity-80">Risk Score: {riskData.risk_score}/3</p>
                            </div>
                        </div>

                        {/* Risk Metrics Grid */}
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-6">
                            {/* Volatility Score */}
                            <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-6">
                                <div className="flex items-center justify-between mb-2">
                                    <p className="text-sm text-gray-400">Annualized Volatility</p>
                                    <Activity className="w-4 h-4 text-[#1cd4a8]" />
                                </div>
                                <p className="text-3xl font-bold text-white">{riskData.volatility_score}%</p>
                                <p className="text-xs text-gray-500 mt-2">
                                    {riskData.volatility_score < 20 ? 'Low volatility' : riskData.volatility_score < 40 ? 'Moderate volatility' : 'High volatility'}
                                </p>
                            </div>

                            {/* Max Drawdown */}
                            <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-6">
                                <div className="flex items-center justify-between mb-2">
                                    <p className="text-sm text-gray-400">Max Drawdown</p>
                                    <TrendingDown className="w-4 h-4 text-red-400" />
                                </div>
                                <p className="text-3xl font-bold text-red-400">{riskData.max_drawdown}%</p>
                                <p className="text-xs text-gray-500 mt-2">Largest peak-to-trough decline</p>
                            </div>

                            {/* Sharpe Ratio */}
                            <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-6">
                                <div className="flex items-center justify-between mb-2">
                                    <p className="text-sm text-gray-400">Sharpe Ratio</p>
                                    <TrendingUp className="w-4 h-4 text-[#1cd4a8]" />
                                </div>
                                <p className="text-3xl font-bold text-white">{riskData.sharpe_ratio}</p>
                                <p className="text-xs text-gray-500 mt-2">
                                    {riskData.sharpe_ratio > 1 ? 'Good risk-adjusted returns' : riskData.sharpe_ratio > 0 ? 'Moderate returns' : 'Poor returns'}
                                </p>
                            </div>

                            {/* Recent Volatility */}
                            <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-6">
                                <div className="flex items-center justify-between mb-2">
                                    <p className="text-sm text-gray-400">Recent Volatility (30d)</p>
                                    <Activity className="w-4 h-4 text-yellow-400" />
                                </div>
                                <p className="text-3xl font-bold text-white">{riskData.recent_volatility}%</p>
                                <p className="text-xs text-gray-500 mt-2">Trend: {riskData.volatility_trend}</p>
                            </div>

                            {/* ATR Percent */}
                            {riskData.atr_percent && (
                                <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-6">
                                    <div className="flex items-center justify-between mb-2">
                                        <p className="text-sm text-gray-400">ATR %</p>
                                        <Activity className="w-4 h-4 text-purple-400" />
                                    </div>
                                    <p className="text-3xl font-bold text-white">{riskData.atr_percent}%</p>
                                    <p className="text-xs text-gray-500 mt-2">Average True Range</p>
                                </div>
                            )}

                            {/* Mean Daily Return */}
                            <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-6">
                                <div className="flex items-center justify-between mb-2">
                                    <p className="text-sm text-gray-400">Avg Daily Return</p>
                                    {riskData.mean_daily_return >= 0 ? (
                                        <TrendingUp className="w-4 h-4 text-green-400" />
                                    ) : (
                                        <TrendingDown className="w-4 h-4 text-red-400" />
                                    )}
                                </div>
                                <p className={`text-3xl font-bold ${riskData.mean_daily_return >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                                    {riskData.mean_daily_return >= 0 ? '+' : ''}{riskData.mean_daily_return}%
                                </p>
                                <p className="text-xs text-gray-500 mt-2">Average daily price change</p>
                            </div>
                        </div>

                        {/* Info Box */}
                        <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-4">
                            <p className="text-sm text-blue-400">
                                <strong>Note:</strong> Risk metrics are calculated based on historical price data.
                                Past volatility does not guarantee future risk levels. Use this as one factor in your investment decisions.
                            </p>
                        </div>
                    </>
                )}
            </div>
        </div>
    )
}

import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { TrendingUp, ArrowLeft, Activity, Info } from 'lucide-react'

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'

export default function QuantileForecast({ token }) {
    const navigate = useNavigate()
    const [ticker, setTicker] = useState('')
    const [tickers, setTickers] = useState([])
    const [horizon, setHorizon] = useState(7)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [forecast, setForecast] = useState(null)
    const [showLevels, setShowLevels] = useState({
        50: true,
        80: true,
        90: true
    })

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

    const runForecast = async () => {
        setLoading(true)
        setError('')
        setForecast(null)

        try {
            const levels = Object.entries(showLevels)
                .filter(([_, enabled]) => enabled)
                .map(([level, _]) => parseInt(level))

            const payload = {
                ticker,
                h: horizon,
                levels
            }

            const res = await fetch(`${API_BASE}/forecast/quantile`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify(payload),
            })

            const data = await res.json()
            if (res.ok) {
                setForecast(data)
            } else {
                setError(data.detail || 'Forecast failed')
            }
        } catch (err) {
            setError(`Error: ${err.message}`)
        } finally {
            setLoading(false)
        }
    }

    const getStats = () => {
        if (!forecast || !forecast.forecast.length) return null

        const lastPoint = forecast.forecast[forecast.forecast.length - 1]
        const range = {
            min: lastPoint.lo_90 || lastPoint.lo_80 || lastPoint.lo_50 || lastPoint.median,
            max: lastPoint.hi_90 || lastPoint.hi_80 || lastPoint.hi_50 || lastPoint.median
        }

        return {
            median: lastPoint.median,
            range,
            uncertainty: ((range.max - range.min) / lastPoint.median * 100).toFixed(2)
        }
    }

    const stats = getStats()

    return (
        <div className="min-h-screen bg-gradient-to-br from-[#0a0a0f] via-[#0f0f15] to-[#0a0a0f] text-white">
            {/* Header */}
            <div className="border-b border-[#1f1f24] bg-[#0a0a0f]/80 backdrop-blur-sm sticky top-0 z-50">
                <div className="max-w-7xl mx-auto px-6 py-4">
                    <div className="flex items-center space-x-3">
                        <button
                            onClick={() => navigate('/forecast')}
                            className="p-2 hover:bg-[#1f1f24] rounded-lg transition-all"
                        >
                            <ArrowLeft className="w-5 h-5" />
                        </button>
                        <div className="w-10 h-10 bg-gradient-to-br from-[#1cd4a8] to-[#15a67e] rounded-lg flex items-center justify-center shadow-lg shadow-[#1cd4a8]/20">
                            <TrendingUp className="w-6 h-6 text-white" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold bg-gradient-to-r from-[#1cd4a8] to-[#15e6b1] bg-clip-text text-transparent">
                                Quantile Regression Forecast
                            </h1>
                            <p className="text-xs text-gray-400">Forecast with uncertainty quantification</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Main Content */}
            <div className="max-w-7xl mx-auto px-6 py-8">
                <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                    {/* Configuration Panel */}
                    <div className="lg:col-span-1">
                        <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-6 sticky top-24">
                            <h2 className="text-lg font-bold text-white mb-4">Configuration</h2>

                            {/* Ticker */}
                            <div className="mb-4">
                                <label className="block text-sm text-gray-400 mb-2">Stock Ticker</label>
                                <select
                                    value={ticker}
                                    onChange={(e) => setTicker(e.target.value)}
                                    className="w-full rounded-lg bg-[#0a0a0f] border border-[#1f1f24] text-white px-3 py-2 text-sm focus:border-[#1cd4a8] focus:outline-none"
                                >
                                    {tickers.map((t) => (
                                        <option key={t} value={t}>{t}</option>
                                    ))}
                                </select>
                            </div>

                            {/* Horizon */}
                            <div className="mb-4">
                                <label className="block text-sm text-gray-400 mb-2">Forecast Horizon (days)</label>
                                <input
                                    type="number"
                                    min="1"
                                    max="30"
                                    value={horizon}
                                    onChange={(e) => setHorizon(Number(e.target.value))}
                                    className="w-full rounded-lg bg-[#0a0a0f] border border-[#1f1f24] text-white px-3 py-2 text-sm focus:border-[#1cd4a8] focus:outline-none"
                                />
                            </div>

                            {/* Confidence Levels */}
                            <div className="mb-4">
                                <label className="block text-sm text-gray-400 mb-2">Confidence Intervals</label>
                                <div className="space-y-2">
                                    {[50, 80, 90].map(level => (
                                        <label key={level} className="flex items-center space-x-2 text-sm cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={showLevels[level]}
                                                onChange={(e) => setShowLevels({ ...showLevels, [level]: e.target.checked })}
                                                className="w-4 h-4 rounded bg-[#0a0a0f] border-[#1f1f24] text-[#1cd4a8]"
                                            />
                                            <span className="text-gray-300">{level}% Interval</span>
                                        </label>
                                    ))}
                                </div>
                            </div>

                            {/* Run Button */}
                            <button
                                onClick={runForecast}
                                disabled={loading}
                                className="w-full bg-gradient-to-r from-[#1cd4a8] to-[#15a67e] hover:from-[#15a67e] hover:to-[#1cd4a8] text-black font-bold py-3 rounded-lg transition-all disabled:opacity-50 shadow-lg shadow-[#1cd4a8]/20"
                            >
                                {loading ? (
                                    <span className="flex items-center justify-center">
                                        <Activity className="w-5 h-5 mr-2 animate-spin" />
                                        Forecasting...
                                    </span>
                                ) : (
                                    'Generate Forecast'
                                )}
                            </button>
                        </div>
                    </div>

                    {/* Results Panel */}
                    <div className="lg:col-span-3">
                        {error && (
                            <div className="bg-red-500/10 border border-red-500/20 text-red-400 px-4 py-3 rounded-lg mb-6">
                                {error}
                            </div>
                        )}

                        {forecast && stats && (
                            <>
                                {/* Summary Cards */}
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                                    <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-4">
                                        <p className="text-xs text-gray-400 mb-1">Median Forecast</p>
                                        <p className="text-2xl font-bold text-[#1cd4a8]">Rs. {stats.median.toFixed(2)}</p>
                                    </div>
                                    <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-4">
                                        <p className="text-xs text-gray-400 mb-1">Price Range</p>
                                        <p className="text-sm font-semibold text-white">
                                            Rs. {stats.range.min.toFixed(2)} - {stats.range.max.toFixed(2)}
                                        </p>
                                    </div>
                                    <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-4">
                                        <p className="text-xs text-gray-400 mb-1">Uncertainty</p>
                                        <p className="text-2xl font-bold text-yellow-400">±{stats.uncertainty}%</p>
                                    </div>
                                </div>

                                {/* Understanding Quantiles Section */}
                                <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-6 mb-6">
                                    <h3 className="text-lg font-bold text-white mb-4 flex items-center">
                                        <Info className="w-5 h-5 mr-2 text-[#1cd4a8]" />
                                        Understanding Prediction Intervals
                                    </h3>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                                        <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4">
                                            <div className="flex items-start space-x-3">
                                                <div className="w-1 h-full bg-[#1cd4a8] rounded-full flex-shrink-0"></div>
                                                <div>
                                                    <p className="font-semibold text-[#1cd4a8] mb-1">Median Forecast</p>
                                                    <p className="text-gray-400 text-xs">The most likely predicted price - the central forecast value.</p>
                                                </div>
                                            </div>
                                        </div>
                                        <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4">
                                            <div className="flex items-start space-x-3">
                                                <div className="w-4 h-4 bg-[#1cd4a8]/30 rounded mt-0.5 flex-shrink-0"></div>
                                                <div>
                                                    <p className="font-semibold text-white mb-1">50% Interval</p>
                                                    <p className="text-gray-400 text-xs"><strong>50% chance</strong> the actual price falls within this range.</p>
                                                </div>
                                            </div>
                                        </div>
                                        <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4">
                                            <div className="flex items-start space-x-3">
                                                <div className="w-4 h-4 bg-[#1cd4a8]/20 rounded mt-0.5 flex-shrink-0"></div>
                                                <div>
                                                    <p className="font-semibold text-white mb-1">80% Interval</p>
                                                    <p className="text-gray-400 text-xs"><strong>80% chance</strong> the actual price falls within this wider range.</p>
                                                </div>
                                            </div>
                                        </div>
                                        <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4">
                                            <div className="flex items-start space-x-3">
                                                <div className="w-4 h-4 bg-[#1cd4a8]/10 rounded mt-0.5 flex-shrink-0"></div>
                                                <div>
                                                    <p className="font-semibold text-white mb-1">90% Interval</p>
                                                    <p className="text-gray-400 text-xs"><strong>90% chance</strong> the actual price falls within this widest range.</p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Enhanced Visualization */}
                                <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-6">
                                    <h3 className="text-lg font-bold text-white mb-4">Daily Forecast Breakdown</h3>

                                    <div className="space-y-4">
                                        {forecast.forecast.map((point, idx) => {
                                            const maxVal = Math.max(...forecast.forecast.map(p => p.hi_90 || p.hi_80 || p.hi_50 || p.median))
                                            const minVal = Math.min(...forecast.forecast.map(p => p.lo_90 || p.lo_80 || p.lo_50 || p.median))
                                            const range = maxVal - minVal

                                            return (
                                                <div key={idx} className="relative">
                                                    <div className="flex items-center justify-between text-xs mb-2">
                                                        <span className="font-semibold text-white">Day {idx + 1} - {point.ds}</span>
                                                        <span className="text-[#1cd4a8] font-bold">Median: Rs. {point.median.toFixed(2)}</span>
                                                    </div>
                                                    <div className="relative h-12 bg-[#0a0a0f] rounded-lg border border-[#1f1f24]">
                                                        {/* 90% interval */}
                                                        {point.lo_90 && point.hi_90 && showLevels[90] && (
                                                            <div
                                                                className="absolute h-full bg-[#1cd4a8]/10 rounded-lg"
                                                                style={{
                                                                    left: `${((point.lo_90 - minVal) / range) * 100}%`,
                                                                    width: `${((point.hi_90 - point.lo_90) / range) * 100}%`
                                                                }}
                                                            />
                                                        )}
                                                        {/* 80% interval */}
                                                        {point.lo_80 && point.hi_80 && showLevels[80] && (
                                                            <div
                                                                className="absolute h-full bg-[#1cd4a8]/20 rounded-lg"
                                                                style={{
                                                                    left: `${((point.lo_80 - minVal) / range) * 100}%`,
                                                                    width: `${((point.hi_80 - point.lo_80) / range) * 100}%`
                                                                }}
                                                            />
                                                        )}
                                                        {/* 50% interval */}
                                                        {point.lo_50 && point.hi_50 && showLevels[50] && (
                                                            <div
                                                                className="absolute h-full bg-[#1cd4a8]/30 rounded-lg"
                                                                style={{
                                                                    left: `${((point.lo_50 - minVal) / range) * 100}%`,
                                                                    width: `${((point.hi_50 - point.lo_50) / range) * 100}%`
                                                                }}
                                                            />
                                                        )}
                                                        {/* Median line */}
                                                        <div
                                                            className="absolute top-0 bottom-0 w-1 bg-[#1cd4a8] shadow-lg shadow-[#1cd4a8]/50"
                                                            style={{
                                                                left: `${((point.median - minVal) / range) * 100}%`
                                                            }}
                                                        />
                                                    </div>
                                                    {/* Price range labels */}
                                                    <div className="flex justify-between text-xs mt-1 text-gray-500">
                                                        <span>Low: Rs. {(point.lo_90 || point.lo_80 || point.lo_50 || point.median).toFixed(2)}</span>
                                                        <span>High: Rs. {(point.hi_90 || point.hi_80 || point.hi_50 || point.median).toFixed(2)}</span>
                                                    </div>
                                                </div>
                                            )
                                        })}
                                    </div>

                                    {/* Legend */}
                                    <div className="mt-6 pt-4 border-t border-[#1f1f24]">
                                        <p className="text-xs text-gray-400 mb-3">Legend:</p>
                                        <div className="flex flex-wrap gap-4 text-xs">
                                            <div className="flex items-center space-x-2">
                                                <div className="w-1 h-4 bg-[#1cd4a8] shadow-lg shadow-[#1cd4a8]/50"></div>
                                                <span className="text-gray-300">Median Forecast</span>
                                            </div>
                                            {showLevels[50] && (
                                                <div className="flex items-center space-x-2">
                                                    <div className="w-4 h-4 bg-[#1cd4a8]/30 rounded"></div>
                                                    <span className="text-gray-300">50% Confidence</span>
                                                </div>
                                            )}
                                            {showLevels[80] && (
                                                <div className="flex items-center space-x-2">
                                                    <div className="w-4 h-4 bg-[#1cd4a8]/20 rounded"></div>
                                                    <span className="text-gray-300">80% Confidence</span>
                                                </div>
                                            )}
                                            {showLevels[90] && (
                                                <div className="flex items-center space-x-2">
                                                    <div className="w-4 h-4 bg-[#1cd4a8]/10 rounded"></div>
                                                    <span className="text-gray-300">90% Confidence</span>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </>
                        )}

                        {!forecast && !loading && !error && (
                            <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-12 text-center">
                                <TrendingUp className="w-16 h-16 text-gray-600 mx-auto mb-4" />
                                <p className="text-gray-400">Configure your forecast and click "Generate Forecast" to see results</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    )
}

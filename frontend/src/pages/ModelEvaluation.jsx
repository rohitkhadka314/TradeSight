import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { FlaskConical, ArrowLeft, Activity, AlertCircle, TrendingUp, TrendingDown } from 'lucide-react'

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'

export default function ModelEvaluation({ token }) {
    const navigate = useNavigate()
    const [ticker, setTicker] = useState('')
    const [tickers, setTickers] = useState([])
    const [testDays, setTestDays] = useState(30)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [result, setResult] = useState(null)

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

    const runEvaluation = async () => {
        if (!ticker) return
        setLoading(true)
        setError('')
        setResult(null)

        try {
            const res = await fetch(
                `${API_BASE}/forecast/evaluate?ticker=${ticker}&test_days=${testDays}`,
                { headers: { Authorization: `Bearer ${token}` } }
            )
            const data = await res.json()
            if (res.ok) {
                setResult(data)
            } else {
                setError(data.detail || 'Evaluation failed')
            }
        } catch (err) {
            setError(`Error: ${err.message}`)
        } finally {
            setLoading(false)
        }
    }

    // Colour helper for absolute error relative to mean error
    const errorColor = (err, mae) => {
        if (err <= mae * 0.5) return 'text-green-400'
        if (err <= mae * 1.5) return 'text-yellow-400'
        return 'text-red-400'
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-[#0a0a0f] via-[#0f0f15] to-[#0a0a0f] text-white">
            {/* ─── Header ─── */}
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
                            <FlaskConical className="w-6 h-6 text-white" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold bg-gradient-to-r from-[#1cd4a8] to-[#15e6b1] bg-clip-text text-transparent">
                                Model Evaluation
                            </h1>
                            <p className="text-xs text-gray-400">Train / test split · MAE · RMSE · MAPE</p>
                        </div>
                    </div>
                </div>
            </div>

            <div className="max-w-7xl mx-auto px-6 py-8">
                {/* ─── Configuration ─── */}
                <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-6 mb-6">
                    <h2 className="text-lg font-bold text-white mb-4">Evaluation Setup</h2>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                        {/* Ticker */}
                        <div>
                            <label className="block text-sm text-gray-400 mb-2">Stock Ticker</label>
                            <select
                                value={ticker}
                                onChange={(e) => setTicker(e.target.value)}
                                className="w-full rounded-lg bg-[#0a0a0f] border border-[#1f1f24] text-white px-4 py-2.5 focus:border-[#1cd4a8] focus:outline-none"
                            >
                                {tickers.map((t) => (
                                    <option key={t} value={t}>{t}</option>
                                ))}
                            </select>
                        </div>

                        {/* Test window */}
                        <div>
                            <label className="block text-sm text-gray-400 mb-2">
                                Test Window (days held out)
                            </label>
                            <input
                                type="number"
                                min="7"
                                max="90"
                                value={testDays}
                                onChange={(e) => setTestDays(Number(e.target.value))}
                                className="w-full rounded-lg bg-[#0a0a0f] border border-[#1f1f24] text-white px-4 py-2.5 focus:border-[#1cd4a8] focus:outline-none"
                            />
                            <p className="text-xs text-gray-500 mt-1">
                                Model trains on all data except the last {testDays} rows
                            </p>
                        </div>

                        {/* Run button */}
                        <button
                            onClick={runEvaluation}
                            disabled={loading || !ticker}
                            className="w-full bg-gradient-to-r from-[#1cd4a8] to-[#15a67e] hover:from-[#15a67e] hover:to-[#1cd4a8] text-black font-bold py-2.5 rounded-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-[#1cd4a8]/20"
                        >
                            {loading ? (
                                <span className="flex items-center justify-center">
                                    <Activity className="w-5 h-5 mr-2 animate-spin" />
                                    Evaluating…
                                </span>
                            ) : (
                                'Run Evaluation'
                            )}
                        </button>
                    </div>

                    {/* Info note */}
                    <div className="mt-4 bg-blue-500/10 border border-blue-500/20 rounded-lg px-4 py-3 text-xs text-blue-300">
                        <strong>How it works:</strong> TimeGPT is trained on the historical data{' '}
                        <em>excluding</em> the last <strong>{testDays} days</strong>, then asked to forecast
                        exactly those {testDays} days. The forecast is compared against the actual prices to
                        compute error metrics.
                    </div>
                </div>

                {/* ─── Error ─── */}
                {error && (
                    <div className="bg-red-500/10 border border-red-500/20 text-red-400 px-4 py-3 rounded-lg mb-6 flex items-start">
                        <AlertCircle className="w-5 h-5 mr-2 flex-shrink-0 mt-0.5" />
                        <span>{error}</span>
                    </div>
                )}

                {/* ─── Loading skeleton ─── */}
                {loading && (
                    <div className="text-center py-16">
                        <Activity className="w-10 h-10 animate-spin mx-auto text-[#1cd4a8]" />
                        <p className="text-gray-400 mt-4">Running evaluation — this may take a moment…</p>
                    </div>
                )}

                {/* ─── Results ─── */}
                {result && !loading && (
                    <>
                        {/* Dataset split info */}
                        <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-4 mb-6 flex flex-wrap gap-6 text-sm">
                            <div>
                                <p className="text-gray-400">Ticker</p>
                                <p className="font-bold text-white text-lg">{result.ticker}</p>
                            </div>
                            <div>
                                <p className="text-gray-400">Train rows</p>
                                <p className="font-bold text-[#1cd4a8] text-lg">{result.train_size}</p>
                            </div>
                            <div>
                                <p className="text-gray-400">Test rows</p>
                                <p className="font-bold text-white text-lg">{result.test_size}</p>
                            </div>
                            <div className="flex-1 flex justify-end items-center">
                                <div className="flex items-center space-x-2 text-xs text-gray-500">
                                    <div className="w-20 h-3 bg-[#1cd4a8]/40 rounded-full" />
                                    <span>Train ({result.train_size})</span>
                                    <div className="w-6 h-3 bg-yellow-400/60 rounded-full" />
                                    <span>Test ({result.test_size})</span>
                                </div>
                            </div>
                        </div>

                        {/* Metric cards */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                            <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-6 text-center">
                                <p className="text-xs text-gray-400 mb-1">MAE</p>
                                <p className="text-3xl font-bold text-[#1cd4a8]">{result.mae}</p>
                                <p className="text-xs text-gray-500 mt-2">Mean Absolute Error</p>
                                <p className="text-xs text-gray-600 mt-1">Avg. deviation in price units</p>
                            </div>
                            <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-6 text-center">
                                <p className="text-xs text-gray-400 mb-1">RMSE</p>
                                <p className="text-3xl font-bold text-yellow-400">{result.rmse}</p>
                                <p className="text-xs text-gray-500 mt-2">Root Mean Squared Error</p>
                                <p className="text-xs text-gray-600 mt-1">Penalises large errors more</p>
                            </div>
                            <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-6 text-center">
                                <p className="text-xs text-gray-400 mb-1">MAPE</p>
                                <p className="text-3xl font-bold text-purple-400">
                                    {result.mape != null ? `${result.mape}%` : 'N/A'}
                                </p>
                                <p className="text-xs text-gray-500 mt-2">Mean Absolute % Error</p>
                                <p className="text-xs text-gray-600 mt-1">Scale-independent accuracy</p>
                            </div>
                        </div>

                        {/* Per-day breakdown */}
                        <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-6">
                            <h3 className="text-lg font-bold text-white mb-4">
                                Day-by-Day Actual vs Predicted
                            </h3>

                            {/* Mini bar chart of errors */}
                            <div className="mb-6">
                                <p className="text-xs text-gray-400 mb-2">Absolute Error per Day</p>
                                <div className="flex items-end space-x-0.5 h-20">
                                    {result.per_day.map((d, i) => {
                                        const maxErr = Math.max(...result.per_day.map((x) => x.error))
                                        const height = maxErr > 0 ? (d.error / maxErr) * 100 : 0
                                        const col =
                                            d.error <= result.mae * 0.5
                                                ? 'bg-green-500'
                                                : d.error <= result.mae * 1.5
                                                ? 'bg-yellow-400'
                                                : 'bg-red-500'
                                        return (
                                            <div
                                                key={i}
                                                title={`Day ${i + 1} (${d.date}): error = ${d.error.toFixed(2)}`}
                                                className={`flex-1 ${col} rounded-t transition-all`}
                                                style={{ height: `${Math.max(height, 3)}%` }}
                                            />
                                        )
                                    })}
                                </div>
                                <div className="flex justify-between text-xs text-gray-500 mt-1">
                                    <span>Day 1</span>
                                    <span>Day {result.per_day.length}</span>
                                </div>
                            </div>

                            {/* Table */}
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead>
                                        <tr className="border-b border-[#1f1f24] text-gray-400 text-left">
                                            <th className="pb-3 pr-4">Day</th>
                                            <th className="pb-3 pr-4">Date</th>
                                            <th className="pb-3 pr-4">Actual (Rs.)</th>
                                            <th className="pb-3 pr-4">Predicted (Rs.)</th>
                                            <th className="pb-3 pr-4">Abs. Error</th>
                                            <th className="pb-3">Direction</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {result.per_day.map((d, i) => {
                                            const diff = d.predicted - d.actual
                                            const pctErr = d.actual !== 0
                                                ? ((d.error / Math.abs(d.actual)) * 100).toFixed(2)
                                                : '—'
                                            return (
                                                <tr
                                                    key={i}
                                                    className="border-b border-[#1f1f24]/50 hover:bg-[#0a0a0f] transition-colors"
                                                >
                                                    <td className="py-2.5 pr-4 text-gray-400">{i + 1}</td>
                                                    <td className="py-2.5 pr-4 text-white font-mono text-xs">{d.date}</td>
                                                    <td className="py-2.5 pr-4 text-white font-semibold">
                                                        {d.actual.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                                                    </td>
                                                    <td className="py-2.5 pr-4 text-[#1cd4a8]">
                                                        {d.predicted.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                                                    </td>
                                                    <td className={`py-2.5 pr-4 font-mono ${errorColor(d.error, result.mae)}`}>
                                                        {d.error.toFixed(2)}{' '}
                                                        <span className="text-gray-500 text-xs">({pctErr}%)</span>
                                                    </td>
                                                    <td className="py-2.5">
                                                        {diff >= 0 ? (
                                                            <span className="flex items-center text-green-400 text-xs">
                                                                <TrendingUp className="w-3 h-3 mr-1" /> Over
                                                            </span>
                                                        ) : (
                                                            <span className="flex items-center text-red-400 text-xs">
                                                                <TrendingDown className="w-3 h-3 mr-1" /> Under
                                                            </span>
                                                        )}
                                                    </td>
                                                </tr>
                                            )
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            {/* Legend */}
                            <div className="mt-4 pt-4 border-t border-[#1f1f24] flex flex-wrap gap-4 text-xs text-gray-400">
                                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-green-500 inline-block" /> Error ≤ 0.5× MAE (great)</span>
                                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-yellow-400 inline-block" /> Error ≤ 1.5× MAE (ok)</span>
                                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-red-500 inline-block" /> Error &gt; 1.5× MAE (poor)</span>
                            </div>
                        </div>
                    </>
                )}

                {/* ─── Empty state ─── */}
                {!result && !loading && !error && (
                    <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-16 text-center">
                        <FlaskConical className="w-16 h-16 text-gray-600 mx-auto mb-4" />
                        <p className="text-gray-400">
                            Select a ticker and test window, then click{' '}
                            <span className="text-[#1cd4a8] font-semibold">"Run Evaluation"</span> to see
                            how well TimeGPT predicts on held-out data.
                        </p>
                    </div>
                )}
            </div>
        </div>
    )
}

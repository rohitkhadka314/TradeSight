import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Target, Activity, ArrowLeft, TrendingUp, TrendingDown } from 'lucide-react'

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'

export default function Backtesting({ token }) {
    const navigate = useNavigate()
    const [ticker, setTicker] = useState('')
    const [tickers, setTickers] = useState([])
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [results, setResults] = useState(null)

    // Strategy parameters
    const [initialCapital, setInitialCapital] = useState(10000)
    const [smaShort, setSmaShort] = useState(20)
    const [smaLong, setSmaLong] = useState(50)
    const [emaPeriod, setEmaPeriod] = useState(12)
    const [rsiPeriod, setRsiPeriod] = useState(14)
    const [rsiOversold, setRsiOversold] = useState(30)
    const [rsiOverbought, setRsiOverbought] = useState(70)
    const [useSma, setUseSma] = useState(true)
    const [useRsi, setUseRsi] = useState(true)
    const [useMacd, setUseMacd] = useState(false)
    const [useBb, setUseBb] = useState(false)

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

    const runBacktest = async () => {
        setLoading(true)
        setError('')
        setResults(null)

        try {
            const payload = {
                ticker,
                initial_capital: initialCapital,
                sma_short: smaShort,
                sma_long: smaLong,
                ema_period: emaPeriod,
                rsi_period: rsiPeriod,
                rsi_oversold: rsiOversold,
                rsi_overbought: rsiOverbought,
                use_sma: useSma,
                use_rsi: useRsi,
                use_macd: useMacd,
                use_bb: useBb,
            }

            const res = await fetch(`${API_BASE}/forecast/backtest`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify(payload),
            })

            const data = await res.json()
            if (res.ok) {
                setResults(data)
            } else {
                setError(data.detail || 'Backtesting failed')
            }
        } catch (err) {
            setError(`Error: ${err.message}`)
        } finally {
            setLoading(false)
        }
    }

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
                            <Target className="w-6 h-6 text-white" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold bg-gradient-to-r from-[#1cd4a8] to-[#15e6b1] bg-clip-text text-transparent">
                                Strategy Backtesting
                            </h1>
                            <p className="text-xs text-gray-400">Test your technical indicator strategies</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Main Content */}
            <div className="max-w-7xl mx-auto px-6 py-8">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Configuration Panel */}
                    <div className="lg:col-span-1">
                        <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-6 sticky top-24">
                            <h2 className="text-lg font-bold text-white mb-4">Strategy Configuration</h2>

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

                            {/* Initial Capital */}
                            <div className="mb-4">
                                <label className="block text-sm text-gray-400 mb-2">Initial Capital (Rs.)</label>
                                <input
                                    type="number"
                                    min="100"
                                    max="10000000"
                                    step="1000"
                                    value={initialCapital}
                                    onChange={(e) => setInitialCapital(Number(e.target.value))}
                                    className="w-full rounded-lg bg-[#0a0a0f] border border-[#1f1f24] text-white px-3 py-2 text-sm focus:border-[#1cd4a8] focus:outline-none"
                                />
                                <p className="text-xs text-gray-500 mt-1">Starting capital for backtesting</p>
                            </div>

                            {/* Strategy Toggles */}
                            <div className="mb-4 space-y-2">
                                <label className="flex items-center space-x-2 text-sm cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={useSma}
                                        onChange={(e) => setUseSma(e.target.checked)}
                                        className="w-4 h-4 rounded bg-[#0a0a0f] border-[#1f1f24] text-[#1cd4a8]"
                                    />
                                    <span className="text-gray-300">Use SMA Crossover</span>
                                </label>
                                <label className="flex items-center space-x-2 text-sm cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={useRsi}
                                        onChange={(e) => setUseRsi(e.target.checked)}
                                        className="w-4 h-4 rounded bg-[#0a0a0f] border-[#1f1f24] text-[#1cd4a8]"
                                    />
                                    <span className="text-gray-300">Use RSI</span>
                                </label>
                                <label className="flex items-center space-x-2 text-sm cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={useMacd}
                                        onChange={(e) => setUseMacd(e.target.checked)}
                                        className="w-4 h-4 rounded bg-[#0a0a0f] border-[#1f1f24] text-[#1cd4a8]"
                                    />
                                    <span className="text-gray-300">Use MACD</span>
                                </label>
                                <label className="flex items-center space-x-2 text-sm cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={useBb}
                                        onChange={(e) => setUseBb(e.target.checked)}
                                        className="w-4 h-4 rounded bg-[#0a0a0f] border-[#1f1f24] text-[#1cd4a8]"
                                    />
                                    <span className="text-gray-300">Use Bollinger Bands</span>
                                </label>
                            </div>

                            {/* SMA Parameters */}
                            {useSma && (
                                <div className="mb-4 space-y-3">
                                    <div>
                                        <label className="block text-sm text-gray-400 mb-1">Short SMA Period</label>
                                        <input
                                            type="number"
                                            min="5"
                                            max="100"
                                            value={smaShort}
                                            onChange={(e) => setSmaShort(Number(e.target.value))}
                                            className="w-full rounded-lg bg-[#0a0a0f] border border-[#1f1f24] text-white px-3 py-2 text-sm focus:border-[#1cd4a8] focus:outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm text-gray-400 mb-1">Long SMA Period</label>
                                        <input
                                            type="number"
                                            min="20"
                                            max="200"
                                            value={smaLong}
                                            onChange={(e) => setSmaLong(Number(e.target.value))}
                                            className="w-full rounded-lg bg-[#0a0a0f] border border-[#1f1f24] text-white px-3 py-2 text-sm focus:border-[#1cd4a8] focus:outline-none"
                                        />
                                    </div>
                                </div>
                            )}

                            {/* RSI Parameters */}
                            {useRsi && (
                                <div className="mb-4 space-y-3">
                                    <div>
                                        <label className="block text-sm text-gray-400 mb-1">RSI Period</label>
                                        <input
                                            type="number"
                                            min="5"
                                            max="30"
                                            value={rsiPeriod}
                                            onChange={(e) => setRsiPeriod(Number(e.target.value))}
                                            className="w-full rounded-lg bg-[#0a0a0f] border border-[#1f1f24] text-white px-3 py-2 text-sm focus:border-[#1cd4a8] focus:outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm text-gray-400 mb-1">RSI Oversold</label>
                                        <input
                                            type="number"
                                            min="10"
                                            max="40"
                                            value={rsiOversold}
                                            onChange={(e) => setRsiOversold(Number(e.target.value))}
                                            className="w-full rounded-lg bg-[#0a0a0f] border border-[#1f1f24] text-white px-3 py-2 text-sm focus:border-[#1cd4a8] focus:outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm text-gray-400 mb-1">RSI Overbought</label>
                                        <input
                                            type="number"
                                            min="60"
                                            max="90"
                                            value={rsiOverbought}
                                            onChange={(e) => setRsiOverbought(Number(e.target.value))}
                                            className="w-full rounded-lg bg-[#0a0a0f] border border-[#1f1f24] text-white px-3 py-2 text-sm focus:border-[#1cd4a8] focus:outline-none"
                                        />
                                    </div>
                                </div>
                            )}

                            {/* EMA Parameter */}
                            <div className="mb-4">
                                <label className="block text-sm text-gray-400 mb-1">EMA Period</label>
                                <input
                                    type="number"
                                    min="5"
                                    max="50"
                                    value={emaPeriod}
                                    onChange={(e) => setEmaPeriod(Number(e.target.value))}
                                    className="w-full rounded-lg bg-[#0a0a0f] border border-[#1f1f24] text-white px-3 py-2 text-sm focus:border-[#1cd4a8] focus:outline-none"
                                />
                            </div>

                            {/* Run Button */}
                            <button
                                onClick={runBacktest}
                                disabled={loading}
                                className="w-full bg-gradient-to-r from-[#1cd4a8] to-[#15a67e] hover:from-[#15a67e] hover:to-[#1cd4a8] text-black font-bold py-3 rounded-lg transition-all disabled:opacity-50 shadow-lg shadow-[#1cd4a8]/20"
                            >
                                {loading ? (
                                    <span className="flex items-center justify-center">
                                        <Activity className="w-5 h-5 mr-2 animate-spin" />
                                        Running...
                                    </span>
                                ) : (
                                    'Run Backtest'
                                )}
                            </button>
                        </div>
                    </div>

                    {/* Results Panel */}
                    <div className="lg:col-span-2">
                        {error && (
                            <div className="bg-red-500/10 border border-red-500/20 text-red-400 px-4 py-3 rounded-lg mb-6">
                                {error}
                            </div>
                        )}

                        {results && (
                            <>
                                {/* Summary Cards */}
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                                    <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-4">
                                        <p className="text-xs text-gray-400 mb-1">Total Return</p>
                                        <p className={`text-2xl font-bold ${results.total_return >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                                            {results.total_return >= 0 ? '+' : ''}{results.total_return}%
                                        </p>
                                    </div>
                                    <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-4">
                                        <p className="text-xs text-gray-400 mb-1">Win Rate</p>
                                        <p className="text-2xl font-bold text-[#1cd4a8]">{results.win_rate}%</p>
                                    </div>
                                    <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-4">
                                        <p className="text-xs text-gray-400 mb-1">Trades</p>
                                        <p className="text-2xl font-bold text-white">{results.num_trades}</p>
                                    </div>
                                    <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-4">
                                        <p className="text-xs text-gray-400 mb-1">Max Drawdown</p>
                                        <p className="text-2xl font-bold text-red-400">{results.max_drawdown}%</p>
                                    </div>
                                </div>

                                {/* Detailed Metrics */}
                                <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-6 mb-6">
                                    <h3 className="text-lg font-bold text-white mb-4">Detailed Metrics</h3>
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                        <div>
                                            <p className="text-sm text-gray-400">Avg Profit/Trade</p>
                                            <p className={`text-xl font-semibold ${results.avg_profit_per_trade >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                                                {results.avg_profit_per_trade >= 0 ? '+' : ''}{results.avg_profit_per_trade}%
                                            </p>
                                        </div>
                                        <div>
                                            <p className="text-sm text-gray-400">Profitable Trades</p>
                                            <p className="text-xl font-semibold text-green-400 flex items-center">
                                                <TrendingUp className="w-4 h-4 mr-1" />
                                                {results.profitable_trades}
                                            </p>
                                        </div>
                                        <div>
                                            <p className="text-sm text-gray-400">Losing Trades</p>
                                            <p className="text-xl font-semibold text-red-400 flex items-center">
                                                <TrendingDown className="w-4 h-4 mr-1" />
                                                {results.losing_trades}
                                            </p>
                                        </div>
                                        <div>
                                            <p className="text-sm text-gray-400">Final Equity</p>
                                            <p className="text-xl font-semibold text-white">Rs. {results.final_equity?.toLocaleString()}</p>
                                            <p className="text-xs text-gray-500">(Started with Rs. {results.initial_capital?.toLocaleString()})</p>
                                        </div>
                                    </div>
                                </div>

                                {/* Equity Curve */}
                                {results.equity_curve && results.equity_curve.length > 0 && (
                                    <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-6">
                                        <h3 className="text-lg font-bold text-white mb-4">Equity Curve</h3>
                                        <div className="h-64 flex items-end space-x-1">
                                            {results.equity_curve.map((value, idx) => {
                                                const maxValue = Math.max(...results.equity_curve)
                                                const minValue = Math.min(...results.equity_curve)
                                                const range = maxValue - minValue || 1
                                                const height = ((value - minValue) / range) * 100
                                                const color = value >= (results.initial_capital || 10000) ? 'bg-green-500' : 'bg-red-500'
                                                return (
                                                    <div
                                                        key={idx}
                                                        className={`flex-1 ${color} rounded-t`}
                                                        style={{ height: `${Math.max(height, 2)}%` }}
                                                        title={`Trade ${idx}: ${value.toFixed(2)}`}
                                                    />
                                                )
                                            })}
                                        </div>
                                        <div className="flex justify-between text-xs text-gray-500 mt-2">
                                            <span>Start</span>
                                            <span>End</span>
                                        </div>
                                    </div>
                                )}
                            </>
                        )}

                        {!results && !loading && !error && (
                            <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-12 text-center">
                                <Target className="w-16 h-16 text-gray-600 mx-auto mb-4" />
                                <p className="text-gray-400">Configure your strategy and click "Run Backtest" to see results</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    )
}

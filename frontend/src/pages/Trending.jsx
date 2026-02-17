import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { TrendingUp, Activity, ArrowLeft } from 'lucide-react'

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'

const getTodayDate = () => {
    const now = new Date()
    const offset = now.getTimezoneOffset()
    const localDate = new Date(now.getTime() - offset * 60 * 1000)
    return localDate.toISOString().split('T')[0]
}

export default function Trending({ token }) {
    const navigate = useNavigate()
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [trendingStocks, setTrendingStocks] = useState([])
    const [selectedDate, setSelectedDate] = useState(getTodayDate())

    console.log("Trending Component Rendered")
    console.log("Token:", token)
    console.log("Selected Date:", selectedDate)

    useEffect(() => {
        console.log("Fetching trending for date:", selectedDate)
        fetchTrending(selectedDate)
    }, [token, selectedDate])

    const fetchTrending = async (date) => {
        setLoading(true)
        setError('')
        try {
            const res = await fetch(`${API_BASE}/forecast/trending?limit=20&date=${date}`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            })
            const data = await res.json()
            if (res.ok) {
                setTrendingStocks(data.trending || [])
            } else {
                const errorMessage =
                    typeof data.detail === 'string'
                        ? data.detail
                        : JSON.stringify(data.detail) || 'Failed to fetch trending stocks'
                setError(errorMessage)
            }
        } catch (err) {
            setError(`Error: ${err.message}`)
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="min-h-screen bg-[#0a0a0e] text-white p-6">
            {/* Header */}
            <div className="flex items-center justify-between mb-8">
                <button
                    onClick={() => navigate('/forecast')}
                    className="p-2 hover:bg-[#1f1f24] rounded-lg transition-all"
                >
                    <ArrowLeft size={20} />
                </button>
                <div className="flex-1 ml-4">
                    <h1 className="text-3xl font-bold flex items-center gap-2">
                        <TrendingUp size={32} className="text-green-400" />
                        Trending Stocks
                    </h1>
                    <p className="text-gray-400 text-sm mt-1">Top performing stocks on NEPSE</p>
                </div>
            </div>

            {/* Date Picker */}
            <div className="mb-6">
                <label className="block text-sm font-medium mb-2">Date:</label>
                <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="bg-transparent text-white text-sm focus:outline-none border border-gray-600 rounded px-3 py-2 [&::-webkit-calendar-picker-indicator]:invert"
                />
            </div>

            {/* Main Content */}
            <div className="grid gap-4">
                {error && (
                    <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4 text-red-400">
                        {error}
                    </div>
                )}

                {loading && (
                    <div className="flex items-center justify-center py-8">
                        <Activity className="animate-spin mr-2" />
                        Loading trending stocks...
                    </div>
                )}

                {!loading && trendingStocks.length > 0 && (
                    <div className="grid gap-3">
                        {trendingStocks.map((stock, idx) => (
                            <div
                                key={stock.ticker}
                                className="bg-[#1f1f24] border border-gray-700 rounded-lg p-4 hover:border-gray-600 transition-all"
                            >
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-4">
                                        <span className="text-gray-500 font-semibold">#{idx + 1}</span>
                                        <div>
                                            <p className="font-bold text-lg">{stock.ticker}</p>
                                            <p className="text-gray-400 text-sm">{stock.ticker_name || `Stock ${idx + 1}`}</p>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <div
                                            className={`inline-block px-3 py-1 rounded-lg font-semibold ${stock.change_percent >= 0
                                                    ? 'bg-green-500/20 text-green-400'
                                                    : 'bg-red-500/20 text-red-400'
                                                }`}
                                        >
                                            {stock.change_percent >= 0 ? '+' : ''} {stock.change_percent}%
                                        </div>
                                        <p className="text-gray-300 text-sm mt-2">Price Rs. {stock.price}</p>
                                        <p
                                            className={`text-sm font-medium ${stock.change >= 0 ? 'text-green-400' : 'text-red-400'
                                                }`}
                                        >
                                            {stock.change >= 0 ? '+' : ''} {stock.change}
                                        </p>
                                        {stock.volume_ratio && (
                                            <p className="text-gray-400 text-xs mt-1">Vol Ratio {stock.volume_ratio.toFixed(4)}</p>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {!loading && trendingStocks.length === 0 && !error && (
                    <div className="text-center py-8 text-gray-400">
                        <Activity size={40} className="mx-auto mb-2 opacity-50" />
                        No trending stocks data available
                    </div>
                )}
            </div>
        </div>
    )
}
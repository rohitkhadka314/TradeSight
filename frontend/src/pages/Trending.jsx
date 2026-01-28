import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { TrendingUp, Activity, ArrowLeft } from 'lucide-react'

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'

export default function Trending({ token }) {
    const navigate = useNavigate()
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [trendingStocks, setTrendingStocks] = useState([])

    useEffect(() => {
        fetchTrending()
    }, [token])

    const fetchTrending = async () => {
        setLoading(true)
        setError('')
        try {
            const res = await fetch(`${API_BASE}/forecast/trending?limit=20`, {
                headers: { Authorization: `Bearer ${token}` },
            })
            const data = await res.json()
            if (res.ok) {
                setTrendingStocks(data.trending || [])
            } else {
                setError(data.detail || 'Failed to fetch trending stocks')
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
                            <TrendingUp className="w-6 h-6 text-white" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold bg-gradient-to-r from-[#1cd4a8] to-[#15e6b1] bg-clip-text text-transparent">
                                Trending Stocks
                            </h1>
                            <p className="text-xs text-gray-400">Top performing stocks on NEPSE</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Main Content */}
            <div className="max-w-7xl mx-auto px-6 py-8">
                {error && (
                    <div className="bg-red-500/10 border border-red-500/20 text-red-400 px-4 py-3 rounded-lg mb-6">
                        {error}
                    </div>
                )}

                {loading && (
                    <div className="text-center py-12">
                        <Activity className="w-8 h-8 animate-spin mx-auto text-[#1cd4a8]" />
                        <p className="text-gray-400 mt-4">Loading trending stocks...</p>
                    </div>
                )}

                {!loading && trendingStocks.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                        {trendingStocks.map((stock, idx) => (
                            <div
                                key={stock.ticker}
                                className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-5 hover:border-[#1cd4a8]/50 transition-all"
                            >
                                <div className="flex items-start justify-between mb-3">
                                    <div className="flex-1">
                                        <div className="flex items-center space-x-2 mb-1">
                                            <span className="text-xs text-gray-500">#{idx + 1}</span>
                                            <h3 className="font-bold text-white text-lg">{stock.ticker}</h3>
                                        </div>
                                        <p className="text-xs text-gray-400 line-clamp-1">{stock.ticker_name || `Stock ${idx + 1}`}</p>
                                    </div>
                                    <div
                                        className={`px-2 py-1 rounded text-xs font-semibold whitespace-nowrap ml-2 ${stock.change_percent >= 0
                                                ? 'bg-green-500/20 text-green-400'
                                                : 'bg-red-500/20 text-red-400'
                                            }`}
                                    >
                                        {stock.change_percent >= 0 ? '+' : ''}
                                        {stock.change_percent}%
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <div className="flex justify-between items-center">
                                        <span className="text-sm text-gray-400">Price</span>
                                        <span className="text-lg font-semibold text-[#1cd4a8]">Rs. {stock.price}</span>
                                    </div>
                                    <div className="flex justify-between items-center">
                                        <span className="text-sm text-gray-400">Change</span>
                                        <span className={`text-sm font-medium ${stock.change >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                                            {stock.change >= 0 ? '+' : ''}
                                            {stock.change}
                                        </span>
                                    </div>
                                    {stock.volume_ratio && (
                                        <div className="flex justify-between items-center">
                                            <span className="text-sm text-gray-400">Vol Ratio</span>
                                            <span className="text-sm text-white">{stock.volume_ratio.toFixed(4)}</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {!loading && trendingStocks.length === 0 && !error && (
                    <div className="text-center py-12">
                        <TrendingUp className="w-16 h-16 text-gray-600 mx-auto mb-4" />
                        <p className="text-gray-400">No trending stocks data available</p>
                    </div>
                )}
            </div>
        </div>
    )
}

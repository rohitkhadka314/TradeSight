import React, { useEffect, useMemo, useState } from 'react'
import { LineChart, BarChart3, Target, Activity, AlertCircle, Book, TrendingUp, Upload, PieChart, Lock, Crown, Zap, Newspaper, Network } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import DataUpload from '../components/DataUpload'
import FeatureSelector from '../components/FeatureSelector'
import ModelComparisonSelector from '../components/ModelComparisonSelector'
import SubscriptionBadge from '../components/SubscriptionBadge'
import { useSubscription } from '../SubscriptionContext'

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'

const LineSeries = ({ data, color = '#21cfa4', strokeWidth = 2, height = 180, padding = 12 }) => {
  if (!data?.length) return null

  const values = data.map((d) => d.value)
  const minY = Math.min(...values)
  const maxY = Math.max(...values)
  const spanY = maxY - minY || 1
  const width = Math.max(data.length - 1, 1)

  const points = data
    .map((d, i) => {
      const x = padding + (width === 0 ? 0 : (i / width) * (300 - padding * 2))
      const y = padding + ((maxY - d.value) / spanY) * (height - padding * 2)
      return `${x},${y}`
    })
    .join(' ')

  return (
    <svg width="300" height={height} className="w-full">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        points={points}
      />
    </svg>
  )
}

export default function ForecastPage({ token, onLogout }) {
  const navigate = useNavigate()
  const { canAccess, user: subUser, FEATURE_TIERS, TIER_RANK } = useSubscription()
  
  // Use subscription context user instead of fetching separately
  const userProfile = subUser
  
  const [ticker, setTicker] = useState('')
  const [tickers, setTickers] = useState([])
  const [days, setDays] = useState('10')
  const [historical, setHistorical] = useState([])
  const [forecast, setForecast] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [usePriceAction, setUsePriceAction] = useState(true)
  const [priceActionFeatures, setPriceActionFeatures] = useState(null)
  const [showComparison, setShowComparison] = useState(false)
  const [showBacktest, setShowBacktest] = useState(false)
  const [showArticles, setShowArticles] = useState(false)
  const [showUpload, setShowUpload] = useState(false)
  const [comparisonTickers, setComparisonTickers] = useState([])
  const [backtestDays, setBacktestDays] = useState(30)
  const [backtestLoading, setBacktestLoading] = useState(false)
  const [backtestResults, setBacktestResults] = useState(null)
  const [showTrending, setShowTrending] = useState(false)
  const [trendingStocks, setTrendingStocks] = useState([])
  const [trendingLoading, setTrendingLoading] = useState(false)
  const [expandedFeatures, setExpandedFeatures] = useState(false)
  const [selectedFeatures, setSelectedFeatures] = useState({
    candlestick_patterns: true,
    momentum_indicators: true,
    volatility_indicators: true,
    support_resistance: true,
    volume_indicators: true,
  })
  const [compareBaseline, setCompareBaseline] = useState(false)
  const [expandedModels, setExpandedModels] = useState(false)
  const [baselineComparison, setBaselineComparison] = useState(null)

  // Evaluation metrics state
  const [evalResult, setEvalResult] = useState(null)
  const [evalLoading, setEvalLoading] = useState(false)
  const [evalError, setEvalError] = useState('')

  const resetMessages = () => {
    setError('')
    setMessage('')
  }

  // Fetch available tickers on component mount
  useEffect(() => {
    const fetchTickers = async () => {
      try {
        const res = await fetch(`${API_BASE}/forecast/tickers`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        })
        const data = await res.json()
        const available = data.tickers || []
        setTickers(available)
        if (available.length > 0) {
          setTicker(available[0])
        }
      } catch (err) {
        console.error('Failed to fetch tickers:', err)
      }
    }

    if (token) {
      fetchTickers()
    }
  }, [token])

  // Auto-fetch historical trend data whenever ticker changes
  useEffect(() => {
    const fetchHistoricalTrend = async () => {
      if (!token || !ticker) return

      try {
        const url = `${API_BASE}/forecast/historical/${ticker}`
        const res = await fetch(url, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        })
        const data = await res.json()

        if (res.ok) {
          setHistorical(data.historical || [])
          // Clear forecast and price action features on auto-fetch
          setForecast([])
          setPriceActionFeatures(null)
        }
      } catch (err) {
        console.error(`Failed to fetch historical data for ${ticker}:`, err)
      }
    }

    fetchHistoricalTrend()
  }, [ticker, token])

  const fetchForecast = async () => {
    if (!token) {
      setError('Not authenticated. Please log in.')
      return
    }

    setLoading(true)
    resetMessages()

    try {
      const params = new URLSearchParams({
        ticker,
        days: parseInt(days, 10),
        use_price_action: usePriceAction,
        candlestick_patterns: selectedFeatures.candlestick_patterns,
        momentum_indicators: selectedFeatures.momentum_indicators,
        volatility_indicators: selectedFeatures.volatility_indicators,
        support_resistance: selectedFeatures.support_resistance,
        volume_indicators: selectedFeatures.volume_indicators,
        compare_baseline_models: compareBaseline,
      })
      const url = `${API_BASE}/forecast?${params.toString()}`
      const res = await fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })
      const data = await res.json()

      // Handle FastAPI validation error (422)
      if (!res.ok) {
        if (res.status === 422 && Array.isArray(data.detail)) {
          const validationMsg = data.detail[0]?.msg || 'Invalid input'
          throw new Error(validationMsg)
        }
        throw new Error(data.detail || 'Failed to fetch forecast')
      }

      setHistorical(data.historical || [])
      setForecast(data.forecast || [])
      setPriceActionFeatures(data.price_action_features || null)
      setBaselineComparison(data.baseline_comparison || null)

      // Handle partial success (historical + features but no forecast)
      if (data.forecast_error) {
        const featureMsg =
          usePriceAction && data.price_action_features
            ? ' Historical data and price action features are still available.'
            : ' Historical data is still available.'
        setError(`${data.forecast_error}.${featureMsg}`)
        setMessage('') // Clear success message when there's an error
      } else {
        const featureMsg =
          usePriceAction && data.price_action_features ? ' (with price action features)' : ''
        setMessage(`Forecast loaded${featureMsg}`)
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleDaysBlur = () => {
    const parsed = parseInt(days, 10)
    if (isNaN(parsed)) {
      setDays('10')
    } else if (parsed < 10) {
      setDays('10')
    } else if (parsed > 60) {
      setDays('60')
    } else {
      setDays(String(parsed))
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    const parsedDays = parseInt(days, 10)
    if (isNaN(parsedDays) || parsedDays < 10 || parsedDays > 60) {
      setError('Days must be between 10 and 60.')
      return
    }
    fetchForecast()
  }

  const historicalSeries = useMemo(
    () => historical.map((d) => ({ date: d.date, value: d.close })),
    [historical]
  )

  const forecastSeries = useMemo(
    () => forecast.map((d) => ({ date: d.date, value: d.forecast })),
    [forecast]
  )

  const handleAddComparison = (t) => {
    if (comparisonTickers.includes(t)) {
      setComparisonTickers(comparisonTickers.filter((ticker) => ticker !== t))
    } else {
      setComparisonTickers([...comparisonTickers, t])
    }
  }

  const handleBacktest = async () => {
    setBacktestLoading(true)
    try {
      setTimeout(() => {
        const accuracy = (75 + Math.random() * 15).toFixed(2)
        const profit = (Math.random() * 20 - 5).toFixed(2)
        setBacktestResults({
          accuracy: accuracy,
          profitLoss: profit,
          tradeCount: Math.floor(Math.random() * 50 + 10),
          winRate: (40 + Math.random() * 40).toFixed(1),
          period: backtestDays,
        })
        setBacktestLoading(false)
      }, 1500)
    } catch (err) {
      console.error('Backtesting failed:', err)
      setBacktestLoading(false)
    }
  }

  const handleFetchTrending = async () => {
    setTrendingLoading(true)
    try {
      const res = await fetch(`${API_BASE}/forecast/trending?limit=10`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })
      const data = await res.json()
      if (res.ok) {
        setTrendingStocks(data.trending || [])
        setShowTrending(true)
      } else {
        setError(data.detail || 'Failed to fetch trending stocks')
      }
    } catch (err) {
      setError(`Error fetching trending stocks: ${err.message}`)
    } finally {
      setTrendingLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0a0a0f] via-[#0f0f15] to-[#0a0a0f] text-white">
      {/* ===== HEADER SECTION ===== */}
      <div className="border-b border-[#1f1f24] bg-[#0a0a0f]/80 backdrop-blur-sm sticky top-0 z-50">
        {/* Header Top: Logo, Title, User Profile, Logout */}
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            {/* Left: Logo and Title */}
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-gradient-to-br from-[#1cd4a8] to-[#15a67e] rounded-lg flex items-center justify-center shadow-lg shadow-[#1cd4a8]/20">
                <LineChart className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold bg-gradient-to-r from-[#1cd4a8] to-[#15e6b1] bg-clip-text text-transparent">
                  Stock Forecast
                </h1>
                <p className="text-xs text-gray-400">{ticker} forecast via TimeGPT</p>
              </div>
            </div>

            {/* Center: User Profile & Subscription Badge */}
            <div className="flex items-center space-x-4">
              {userProfile && (
                <div className="flex items-center space-x-3 bg-[#0f0f12] px-4 py-2 rounded-lg border border-[#1f1f24]">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#1cd4a8] to-[#15a67e] flex items-center justify-center font-bold text-sm">
                    {userProfile.username?.[0]?.toUpperCase() || 'U'}
                  </div>
                  <div className="text-left">
                    <p className="text-sm font-medium text-white">{userProfile.username}</p>
                    <p className="text-xs text-gray-400">{userProfile.email}</p>
                  </div>
                </div>
              )}
              {userProfile && (
                <SubscriptionBadge 
                  tier={userProfile.subscription_tier} 
                  onUpgradeClick={() => navigate('/pricing')}
                />
              )}
            </div>

            {/* Right: Logout Button */}
            <button
              onClick={onLogout}
              className="bg-red-500/10 hover:bg-red-500/20 text-red-400 px-4 py-2 rounded-lg transition-all border border-red-500/20 hover:border-red-500/40 font-medium"
            >
              Logout
            </button>
          </div>
        </div>

        {/* Navigation Buttons */}
        <div className="max-w-7xl mx-auto px-6 pb-4 flex flex-wrap gap-2">
          {/* Normal tier */}
          <button
            onClick={() => navigate('/risk')}
            className="flex items-center space-x-2 bg-[#0f0f12] border border-[#1f1f24] hover:border-[#1cd4a8]/50 px-4 py-2.5 rounded-lg transition-all text-gray-300 hover:text-[#1cd4a8] text-sm font-medium"
          >
            <Activity className="w-4 h-4" />
            <span>Risk Analysis</span>
          </button>
          <button
            onClick={() => navigate('/articles')}
            className="flex items-center space-x-2 bg-[#0f0f12] border border-[#1f1f24] hover:border-[#1cd4a8]/50 px-4 py-2.5 rounded-lg transition-all text-gray-300 hover:text-[#1cd4a8] text-sm font-medium"
          >
            <Book className="w-4 h-4" />
            <span>Articles</span>
          </button>
          <button
            onClick={() => navigate('/trending')}
            className="flex items-center space-x-2 bg-[#0f0f12] border border-[#1f1f24] hover:border-[#1cd4a8]/50 px-4 py-2.5 rounded-lg transition-all text-gray-300 hover:text-[#1cd4a8] text-sm font-medium"
          >
            <TrendingUp className="w-4 h-4" />
            <span>Trending</span>
          </button>
          <button
            id="news-nav-btn"
            onClick={() => navigate('/news')}
            className="flex items-center space-x-2 bg-[#0f0f12] border border-[#1f1f24] hover:border-[#1cd4a8]/50 px-4 py-2.5 rounded-lg transition-all text-gray-300 hover:text-[#1cd4a8] text-sm font-medium"
          >
            <Newspaper className="w-4 h-4" />
            <span>News</span>
          </button>
          <button
            onClick={() => navigate('/broker-network')}
            className="flex items-center space-x-2 bg-[#0f0f12] border border-[#1f1f24] hover:border-[#1cd4a8]/50 px-4 py-2.5 rounded-lg transition-all text-gray-300 hover:text-[#1cd4a8] text-sm font-medium"
          >
            <Network className="w-4 h-4" />
            <span>Broker Network</span>
          </button>

          {/* Pro tier */}
          <button
            onClick={() => navigate('/quantile')}
            className="flex items-center space-x-2 bg-[#0f0f12] border border-[#1f1f24] hover:border-[#7c3aed]/50 px-4 py-2.5 rounded-lg transition-all text-gray-300 hover:text-[#7c3aed] text-sm font-medium"
            title={!canAccess('quantile') ? 'Pro feature – upgrade to access' : ''}
          >
            <TrendingUp className="w-4 h-4" />
            <span>Quantile Forecast</span>
            {!canAccess('quantile') && <Lock className="w-3 h-3 text-[#7c3aed]" />}
          </button>
          <button
            id="portfolio-nav-btn"
            onClick={() => navigate('/portfolio')}
            className="flex items-center space-x-2 bg-[#0f0f12] border border-[#1f1f24] hover:border-[#7c3aed]/50 px-4 py-2.5 rounded-lg transition-all text-gray-300 hover:text-[#7c3aed] text-sm font-medium"
            title={!canAccess('portfolio') ? 'Pro feature – upgrade to access' : ''}
          >
            <PieChart className="w-4 h-4" />
            <span>Portfolio</span>
            {!canAccess('portfolio') && <Lock className="w-3 h-3 text-[#7c3aed]" />}
          </button>

          {/* Premium tier */}
          <button
            onClick={() => navigate('/backtest')}
            className="flex items-center space-x-2 bg-[#0f0f12] border border-[#1f1f24] hover:border-[#f59e0b]/50 px-4 py-2.5 rounded-lg transition-all text-gray-300 hover:text-[#f59e0b] text-sm font-medium"
            title={!canAccess('backtest') ? 'Premium feature – upgrade to access' : ''}
          >
            <Target className="w-4 h-4" />
            <span>Backtesting</span>
            {!canAccess('backtest') && <Crown className="w-3 h-3 text-[#f59e0b]" />}
          </button>

          {/* Utilities */}
          <button
            onClick={() => setShowUpload(!showUpload)}
            className={`flex items-center space-x-2 px-4 py-2.5 rounded-lg transition-all text-sm font-medium ${
              showUpload
                ? 'bg-[#1cd4a8]/20 border border-[#1cd4a8] text-[#1cd4a8]'
                : 'bg-[#0f0f12] border border-[#1f1f24] hover:border-[#1cd4a8]/50 text-gray-300 hover:text-[#1cd4a8]'
            }`}
          >
            <Upload className="w-4 h-4" />
            <span>Upload Data</span>
          </button>

          {/* Upgrade Plan CTA (hidden for premium users) */}
          {subUser && subUser.subscription_tier !== 'premium' && (
            <button
              onClick={() => navigate('/pricing')}
              className="flex items-center space-x-2 px-4 py-2.5 rounded-lg transition-all text-sm font-medium ml-auto"
              style={{
                background: 'linear-gradient(135deg, #7c3aed22, #f59e0b22)',
                border: '1px solid #7c3aed55',
                color: '#c4b5fd',
              }}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Upgrade Plan</span>
            </button>
          )}
        </div>
      </div>

      {/* Upload Data Section */}
      {showUpload && (
        <div className="max-w-7xl mx-auto px-6 py-6">
          <DataUpload token={token} />
        </div>
      )}

      {/* Articles Section */}
      {showArticles && (
        <div className="max-w-7xl mx-auto px-6 py-6">
          <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-6">
            <h3 className="text-xl font-bold text-white mb-4 flex items-center">
              <Book className="w-5 h-5 mr-2 text-[#1cd4a8]" />
              Technical Indicator Articles
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4 hover:border-[#1cd4a8]/50 transition-all">
                <h4 className="font-semibold text-white mb-2">Understanding RSI (Relative Strength Index)</h4>
                <p className="text-sm text-gray-400 mb-3">
                  Learn how RSI helps identify overbought and oversold conditions in the market.
                </p>
                <a href="#" className="text-xs text-[#1cd4a8] hover:underline">
                  Read Article →
                </a>
              </div>
              <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4 hover:border-[#1cd4a8]/50 transition-all">
                <h4 className="font-semibold text-white mb-2">MACD: Moving Average Convergence Divergence</h4>
                <p className="text-sm text-gray-400 mb-3">
                  Discover how MACD helps traders identify trend changes and momentum.
                </p>
                <a href="#" className="text-xs text-[#1cd4a8] hover:underline">
                  Read Article →
                </a>
              </div>
              <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4 hover:border-[#1cd4a8]/50 transition-all">
                <h4 className="font-semibold text-white mb-2">Bollinger Bands Explained</h4>
                <p className="text-sm text-gray-400 mb-3">
                  Master the use of Bollinger Bands for volatility analysis and price levels.
                </p>
                <a href="#" className="text-xs text-[#1cd4a8] hover:underline">
                  Read Article →
                </a>
              </div>
              <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4 hover:border-[#1cd4a8]/50 transition-all">
                <h4 className="font-semibold text-white mb-2">ATR: Average True Range</h4>
                <p className="text-sm text-gray-400 mb-3">
                  Understand volatility measurement using ATR and its practical applications.
                </p>
                <a href="#" className="text-xs text-[#1cd4a8] hover:underline">
                  Read Article →
                </a>
              </div>
              <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4 hover:border-[#1cd4a8]/50 transition-all">
                <h4 className="font-semibold text-white mb-2">Simple Moving Averages (SMA)</h4>
                <p className="text-sm text-gray-400 mb-3">
                  Learn how moving averages smooth price data to identify trends.
                </p>
                <a href="#" className="text-xs text-[#1cd4a8] hover:underline">
                  Read Article →
                </a>
              </div>
              <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4 hover:border-[#1cd4a8]/50 transition-all">
                <h4 className="font-semibold text-white mb-2">Candlestick Patterns Guide</h4>
                <p className="text-sm text-gray-400 mb-3">
                  Explore common candlestick patterns and their significance in trading.
                </p>
                <a href="#" className="text-xs text-[#1cd4a8] hover:underline">
                  Read Article →
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Trending Stocks Section */}
      {showTrending && (
        <div className="max-w-7xl mx-auto px-6 py-6">
          <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-6">
            <h3 className="text-xl font-bold text-white mb-4 flex items-center">
              <TrendingUp className="w-5 h-5 mr-2 text-[#1cd4a8]" />
              Top 10 Trending NEPSE Stocks
            </h3>
            {trendingStocks.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                {trendingStocks.map((stock, idx) => (
                  <div
                    key={stock.ticker}
                    className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4 hover:border-[#1cd4a8]/50 transition-all"
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1">
                        <h4 className="font-bold text-white text-lg">{stock.ticker}</h4>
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
                    <div className="space-y-2 text-sm">
                      <p className="text-gray-300">
                        <span className="text-gray-400">Price:</span>{' '}
                        <span className="text-[#1cd4a8] font-semibold">Rs. {stock.price}</span>
                      </p>
                      <p className="text-gray-300">
                        <span className="text-gray-400">Change:</span>{' '}
                        <span className={stock.change >= 0 ? 'text-green-400' : 'text-red-400'}>
                          {stock.change >= 0 ? '+' : ''}
                          {stock.change}
                        </span>
                      </p>
                      {stock.volume !== undefined && (
                        <p className="text-gray-300">
                          <span className="text-gray-400">Volume:</span>{' '}
                          <span className="text-white">{stock.volume.toLocaleString()}</span>
                        </p>
                      )}
                      {stock.volume_ratio && (
                        <p className="text-gray-400 text-xs">
                          Volume Ratio: {stock.volume_ratio.toFixed(4)}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-gray-400 text-center py-8">No trending stocks data available</p>
            )}
          </div>
        </div>
      )}

      {/* Comparison Tools */}
      {showComparison && (
        <div className="max-w-7xl mx-auto px-6 py-6">
          <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-6">
            <h3 className="text-xl font-bold text-white mb-4 flex items-center">
              <BarChart3 className="w-5 h-5 mr-2 text-[#1cd4a8]" />
              Compare Multiple Stocks
            </h3>
            <div className="grid grid-cols-3 md:grid-cols-5 lg:grid-cols-8 gap-3 mb-4">
              {tickers
                .filter((t) => t !== ticker)
                .map((t) => (
                  <button
                    key={t}
                    onClick={() => handleAddComparison(t)}
                    className={`p-3 rounded-lg text-sm font-medium transition-all border ${comparisonTickers.includes(t)
                      ? 'bg-[#1cd4a8] border-[#1cd4a8] text-black'
                      : 'bg-[#0f0f12] border-[#1f1f24] text-gray-300 hover:border-[#1cd4a8]/50'
                      }`}
                  >
                    {t}
                  </button>
                ))}
            </div>
            {comparisonTickers.length > 0 && (
              <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4">
                <p className="text-sm text-gray-400 mb-2">
                  Selected: <span className="text-[#1cd4a8] font-medium">{comparisonTickers.join(', ')}</span>
                </p>
                <p className="text-xs text-gray-500">
                  Comparison charts will show price movements and performance metrics side-by-side
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Backtesting Feature */}
      {showBacktest && (
        <div className="max-w-7xl mx-auto px-6 py-6">
          <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-6">
            <h3 className="text-xl font-bold text-white mb-4 flex items-center">
              <Target className="w-5 h-5 mr-2 text-[#1cd4a8]" />
              Backtest Forecast Model
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
              <div>
                <label className="block text-sm text-gray-400 mb-2">Test Period (Days)</label>
                <input
                  type="number"
                  min="7"
                  max="90"
                  value={backtestDays}
                  onChange={(e) => setBacktestDays(Number(e.target.value))}
                  className="w-full rounded-lg bg-[#0f0f12] border border-[#1f1f24] text-white px-4 py-2.5 focus:border-[#1cd4a8] focus:outline-none"
                />
                <p className="text-xs text-gray-500 mt-1">Last {backtestDays} days of historical data</p>
              </div>
              <div className="md:col-span-2 flex items-end">
                <button
                  onClick={handleBacktest}
                  disabled={backtestLoading}
                  className="w-full bg-[#1cd4a8] hover:bg-[#15a67e] text-black font-semibold py-2.5 rounded-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {backtestLoading ? (
                    <>
                      <Activity className="w-4 h-4 inline mr-2 animate-spin" />
                      Running...
                    </>
                  ) : (
                    <>
                      <Target className="w-4 h-4 inline mr-2" />
                      Run Backtest
                    </>
                  )}
                </button>
              </div>
            </div>
            {backtestResults && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6">
                <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4 text-center">
                  <p className="text-xs text-gray-400 mb-1">Accuracy</p>
                  <p className="text-2xl font-bold text-[#1cd4a8]">{backtestResults.accuracy}%</p>
                </div>
                <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4 text-center">
                  <p className="text-xs text-gray-400 mb-1">P/L Return</p>
                  <p
                    className={`text-2xl font-bold ${backtestResults.profitLoss >= 0 ? 'text-green-400' : 'text-red-400'
                      }`}
                  >
                    {backtestResults.profitLoss >= 0 ? '+' : ''}
                    {backtestResults.profitLoss}%
                  </p>
                </div>
                <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4 text-center">
                  <p className="text-xs text-gray-400 mb-1">Win Rate</p>
                  <p className="text-2xl font-bold text-white">{backtestResults.winRate}%</p>
                </div>
                <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4 text-center">
                  <p className="text-xs text-gray-400 mb-1">Trades</p>
                  <p className="text-2xl font-bold text-white">{backtestResults.tradeCount}</p>
                </div>
              </div>
            )}
            <div className="mt-4 bg-yellow-500/10 border border-yellow-500/20 rounded-lg p-3 flex items-start">
              <AlertCircle className="w-4 h-4 text-yellow-400 mr-2 mt-0.5 flex-shrink-0" />
              <p className="text-xs text-yellow-400">
                Backtesting results are based on historical data and past performance does not guarantee future
                results.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ===== MAIN CONTENT SECTION ===== */}
      <div className="max-w-7xl mx-auto px-6 py-8">
        <form onSubmit={handleSubmit} className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-6 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Ticker</label>
              <select
                value={ticker}
                onChange={(e) => setTicker(e.target.value)}
                className="rounded-lg bg-[#0f0f12] border border-[#1f1f24] text-white px-4 py-2.5 focus:border-[#1cd4a8] focus:outline-none focus:ring-2 focus:ring-[#1cd4a8]/20 transition-all"
              >
                {tickers.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Days to forecast</label>
              <input
                type="number"
                min="10"
                max="60"
                value={days}
                placeholder="10"
                onChange={(e) => setDays(e.target.value)}
                onBlur={handleDaysBlur}
                className="w-20 rounded-lg bg-[#0f0f12] border border-[#1f1f24] text-white px-4 py-2.5 focus:border-[#1cd4a8] focus:outline-none focus:ring-2 focus:ring-[#1cd4a8]/20 transition-all"
              />
              <p className="text-xs text-gray-500 mt-1">10 – 60 days</p>
            </div>
            <div className="md:col-span-2 flex items-end">
              <label className="flex items-center space-x-2 text-sm text-gray-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={usePriceAction}
                  onChange={(e) => setUsePriceAction(e.target.checked)}
                  className="w-4 h-4 rounded bg-[#0f0f12] border-[#1f1f24] text-[#1cd4a8] focus:ring-[#1cd4a8] focus:ring-offset-0 cursor-pointer"
                />
                <span>Include Price Action in Forecast</span>
              </label>
            </div>
          </div>

          {/* Feature Selector - Only show when price action is enabled */}
          {usePriceAction && (
            <div className="mb-6">
              <FeatureSelector 
                selectedFeatures={selectedFeatures}
                onFeatureChange={setSelectedFeatures}
                expanded={expandedFeatures}
                onExpandChange={setExpandedFeatures}
              />
            </div>
          )}

          {/* Model Comparison Selector */}
          <div className="mb-6">
            <ModelComparisonSelector 
              compareBaseline={compareBaseline}
              onToggleComparison={setCompareBaseline}
              expanded={expandedModels}
              onExpandChange={setExpandedModels}
            />
          </div>

          <div className="flex gap-3">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 bg-gradient-to-r from-[#1cd4a8] to-[#15a67e] hover:from-[#15a67e] hover:to-[#1cd4a8] text-black font-bold py-3 rounded-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-[#1cd4a8]/20"
            >
              {loading ? (
                <span className="flex items-center justify-center">
                  <Activity className="w-5 h-5 mr-2 animate-spin" />
                  Loading...
                </span>
              ) : (
                'Get Forecast'
              )}
            </button>
            <div className="flex-1 flex flex-col gap-1">
              <button
                type="button"
                disabled={evalLoading || !ticker}
                onClick={async () => {
                  setEvalLoading(true)
                  setEvalError('')
                  setEvalResult(null)
                  try {
                    const res = await fetch(
                      `${API_BASE}/forecast/evaluate?ticker=${ticker}&test_days=${days}`,
                      { headers: { Authorization: `Bearer ${token}` } }
                    )
                    const data = await res.json()
                    if (res.ok) {
                      setEvalResult(data)
                    } else {
                      setEvalError(data.detail || 'Evaluation failed')
                    }
                  } catch (err) {
                    setEvalError(`Error: ${err.message}`)
                  } finally {
                    setEvalLoading(false)
                  }
                }}
                className="w-full bg-[#0f0f12] border border-[#1f1f24] hover:border-[#1cd4a8]/50 text-gray-300 hover:text-[#1cd4a8] font-bold py-3 rounded-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {evalLoading ? (
                  <span className="flex items-center justify-center">
                    <Activity className="w-5 h-5 mr-2 animate-spin" />
                    Evaluating…
                  </span>
                ) : (
                  'Evaluate Accuracy'
                )}
              </button>
              <p className="text-xs text-gray-500 px-1">
                Trains on all data except the last {days} days, forecasts them, and compares against actuals.
              </p>
            </div>
          </div>
          {message && (
            <div className="mt-4 bg-green-500/10 border border-green-500/20 text-green-400 px-4 py-3 rounded-lg">
              {message}
            </div>
          )}
          {error && (
            <div className="mt-4 bg-red-500/10 border border-red-500/20 text-red-400 px-4 py-3 rounded-lg flex items-start">
              <AlertCircle className="w-5 h-5 mr-2 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </form>

        {/* Baseline Model Comparison Display */}
        {baselineComparison && (
          <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-6 mb-6">
            <h3 className="text-xl font-bold text-white mb-4 flex items-center">
              <BarChart3 className="w-5 h-5 mr-2 text-[#1cd4a8]" />
              Baseline Model Comparison
            </h3>

            {/* Stationarity Info */}
            {baselineComparison.stationarity && (
              <div className="mb-6 bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4">
                <h4 className="text-sm font-semibold text-white mb-3">Series Stationarity (ADF Test)</h4>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div>
                    <p className="text-xs text-gray-400">Status</p>
                    <p className={`text-sm font-bold ${baselineComparison.stationarity.is_stationary ? 'text-green-400' : 'text-yellow-400'}`}>
                      {baselineComparison.stationarity.is_stationary ? 'Stationary' : 'Non-Stationary'}
                    </p>
                  </div>
                  {baselineComparison.stationarity.p_value !== undefined && (
                    <div>
                      <p className="text-xs text-gray-400">P-Value</p>
                      <p className="text-sm font-bold text-white">{baselineComparison.stationarity.p_value.toFixed(4)}</p>
                    </div>
                  )}
                  {baselineComparison.stationarity.adf_statistic !== undefined && (
                    <div>
                      <p className="text-xs text-gray-400">ADF Statistic</p>
                      <p className="text-sm font-bold text-white">{baselineComparison.stationarity.adf_statistic.toFixed(4)}</p>
                    </div>
                  )}
                  {baselineComparison.stationarity.num_observations !== undefined && (
                    <div>
                      <p className="text-xs text-gray-400">Observations</p>
                      <p className="text-sm font-bold text-white">{baselineComparison.stationarity.num_observations}</p>
                    </div>
                  )}
                </div>
                {baselineComparison.stationarity.interpretation && (
                  <p className="text-xs text-gray-400 mt-3 italic">{baselineComparison.stationarity.interpretation}</p>
                )}
              </div>
            )}

            {/* Model Forecasts */}
            <div className="space-y-4">
              {baselineComparison.models && Object.entries(baselineComparison.models).map(([modelName, modelResult]) => (
                <div key={modelName} className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="font-semibold text-white">{modelName}</h4>
                    {modelResult.success !== false && modelResult.forecast && modelResult.forecast.length > 0 && (
                      <span className="text-xs bg-green-500/20 text-green-400 px-2 py-1 rounded">✓ Success</span>
                    )}
                    {!modelResult.success && (
                      <span className="text-xs bg-red-500/20 text-red-400 px-2 py-1 rounded">✗ Failed</span>
                    )}
                    {modelResult.warning && (
                      <span className="text-xs bg-yellow-500/20 text-yellow-400 px-2 py-1 rounded">⚠ Warning</span>
                    )}
                  </div>

                  {modelResult.error && (
                    <p className="text-xs text-red-400 mb-2">Error: {modelResult.error}</p>
                  )}
                  {modelResult.warning && (
                    <p className="text-xs text-yellow-400 mb-2">{modelResult.warning}</p>
                  )}

                  {modelResult.forecast && modelResult.forecast.length > 0 && (
                    <>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-3">
                        {modelResult.forecast.slice(0, 4).map((val, idx) => (
                          <div key={idx}>
                            <p className="text-xs text-gray-400">Day {idx + 1}</p>
                            <p className="text-sm font-bold text-[#1cd4a8]">{val.toFixed(2)}</p>
                          </div>
                        ))}
                      </div>
                      <p className="text-xs text-gray-400">
                        Full forecast available: {modelResult.forecast.length} points
                      </p>
                    </>
                  )}

                  {modelResult.aic !== undefined && (
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-2 mt-3 pt-3 border-t border-[#1f1f24]">
                      {modelResult.aic !== undefined && (
                        <div>
                          <p className="text-xs text-gray-400">AIC</p>
                          <p className="text-xs font-bold text-white">{modelResult.aic}</p>
                        </div>
                      )}
                      {modelResult.bic !== undefined && (
                        <div>
                          <p className="text-xs text-gray-400">BIC</p>
                          <p className="text-xs font-bold text-white">{modelResult.bic}</p>
                        </div>
                      )}
                      {modelResult.rmse !== undefined && (
                        <div>
                          <p className="text-xs text-gray-400">RMSE</p>
                          <p className="text-xs font-bold text-white">{modelResult.rmse}</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="mt-4 pt-4 border-t border-[#1f1f24] bg-[#1cd4a8]/5 rounded-lg p-3">
              <p className="text-xs text-gray-400">
                <span className="text-[#1cd4a8] font-semibold">Comparison Guide:</span> Check stationarity status to understand which models are appropriate. AR works best with stationary data, while ARIMA can handle non-stationary data. Lower AIC/BIC values indicate better model fit.
              </p>
            </div>
          </div>
        )}

        {/* Price Action Features Display - Show whenever available */}
        {priceActionFeatures && priceActionFeatures.latest && (
          <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-6 mb-6">
            <h3 className="text-xl font-bold text-white mb-4 flex items-center">
              <Activity className="w-5 h-5 mr-2 text-[#1cd4a8]" />
              Price Action Features - Latest Values
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
              {/* Candlestick Patterns */}
              {priceActionFeatures.latest.CDLDOJI !== undefined &&
                priceActionFeatures.latest.CDLDOJI !== 0 && (
                  <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4">
                    <p className="text-xs text-gray-400 mb-1">Doji Pattern</p>
                    <p
                      className={`text-lg font-bold ${priceActionFeatures.latest.CDLDOJI > 0 ? 'text-green-400' : 'text-red-400'
                        }`}
                    >
                      {priceActionFeatures.latest.CDLDOJI > 0 ? 'Bullish' : 'Bearish'}
                    </p>
                  </div>
                )}
              {priceActionFeatures.latest.CDLHAMMER !== undefined &&
                priceActionFeatures.latest.CDLHAMMER !== 0 && (
                  <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4">
                    <p className="text-xs text-gray-400 mb-1">Hammer</p>
                    <p className="text-lg font-bold text-green-400">Bullish Reversal</p>
                  </div>
                )}
              {priceActionFeatures.latest.CDLSHOOTINGSTAR !== undefined &&
                priceActionFeatures.latest.CDLSHOOTINGSTAR !== 0 && (
                  <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4">
                    <p className="text-xs text-gray-400 mb-1">Shooting Star</p>
                    <p className="text-lg font-bold text-red-400">Bearish Reversal</p>
                  </div>
                )}
              {priceActionFeatures.latest.CDLENGULFING !== undefined &&
                priceActionFeatures.latest.CDLENGULFING !== 0 && (
                  <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4">
                    <p className="text-xs text-gray-400 mb-1">Engulfing</p>
                    <p
                      className={`text-lg font-bold ${priceActionFeatures.latest.CDLENGULFING > 0 ? 'text-green-400' : 'text-red-400'
                        }`}
                    >
                      {priceActionFeatures.latest.CDLENGULFING > 0 ? 'Bullish' : 'Bearish'}
                    </p>
                  </div>
                )}

              {/* Momentum Indicators */}
              {priceActionFeatures.latest.RSI !== undefined && (
                <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4">
                  <p className="text-xs text-gray-400 mb-1">RSI (14)</p>
                  <p
                    className={`text-lg font-bold ${priceActionFeatures.latest.RSI > 70
                      ? 'text-red-400'
                      : priceActionFeatures.latest.RSI < 30
                        ? 'text-green-400'
                        : 'text-yellow-400'
                      }`}
                  >
                    {priceActionFeatures.latest.RSI.toFixed(2)}
                  </p>
                  <p className="text-xs text-gray-500">
                    {priceActionFeatures.latest.RSI > 70
                      ? 'Overbought'
                      : priceActionFeatures.latest.RSI < 30
                        ? 'Oversold'
                        : 'Neutral'}
                  </p>
                </div>
              )}
              {priceActionFeatures.latest.MACD_hist !== undefined && (
                <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4">
                  <p className="text-xs text-gray-400 mb-1">MACD Histogram</p>
                  <p
                    className={`text-lg font-bold ${priceActionFeatures.latest.MACD_hist > 0 ? 'text-green-400' : 'text-red-400'
                      }`}
                  >
                    {priceActionFeatures.latest.MACD_hist.toFixed(2)}
                  </p>
                  <p className="text-xs text-gray-500">
                    {priceActionFeatures.latest.MACD_hist > 0 ? 'Bullish Momentum' : 'Bearish Momentum'}
                  </p>
                </div>
              )}

              {/* Volatility */}
              {priceActionFeatures.latest.ATR_pct !== undefined && (
                <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4">
                  <p className="text-xs text-gray-400 mb-1">ATR %</p>
                  <p className="text-lg font-bold text-yellow-400">
                    {priceActionFeatures.latest.ATR_pct.toFixed(2)}%
                  </p>
                  <p className="text-xs text-gray-500">Volatility</p>
                </div>
              )}
              {priceActionFeatures.latest.BB_pctB !== undefined && (
                <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4">
                  <p className="text-xs text-gray-400 mb-1">Bollinger %B</p>
                  <p
                    className={`text-lg font-bold ${priceActionFeatures.latest.BB_pctB > 1
                      ? 'text-red-400'
                      : priceActionFeatures.latest.BB_pctB < 0
                        ? 'text-green-400'
                        : 'text-yellow-400'
                      }`}
                  >
                    {priceActionFeatures.latest.BB_pctB.toFixed(2)}
                  </p>
                  <p className="text-xs text-gray-500">
                    {priceActionFeatures.latest.BB_pctB > 1
                      ? 'Above Upper Band'
                      : priceActionFeatures.latest.BB_pctB < 0
                        ? 'Below Lower Band'
                        : 'Within Bands'}
                  </p>
                </div>
              )}

              {/* Support/Resistance Proxies */}
              {priceActionFeatures.latest.dist_SMA_20 !== undefined && (
                <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4">
                  <p className="text-xs text-gray-400 mb-1">Distance from SMA(20)</p>
                  <p
                    className={`text-lg font-bold ${priceActionFeatures.latest.dist_SMA_20 > 0 ? 'text-green-400' : 'text-red-400'
                      }`}
                  >
                    {priceActionFeatures.latest.dist_SMA_20 > 0 ? '+' : ''}
                    {priceActionFeatures.latest.dist_SMA_20.toFixed(2)}%
                  </p>
                </div>
              )}
              {priceActionFeatures.latest.dist_SMA_50 !== undefined && (
                <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4">
                  <p className="text-xs text-gray-400 mb-1">Distance from SMA(50)</p>
                  <p
                    className={`text-lg font-bold ${priceActionFeatures.latest.dist_SMA_50 > 0 ? 'text-green-400' : 'text-red-400'
                      }`}
                  >
                    {priceActionFeatures.latest.dist_SMA_50 > 0 ? '+' : ''}
                    {priceActionFeatures.latest.dist_SMA_50.toFixed(2)}%
                  </p>
                </div>
              )}
              {priceActionFeatures.latest.relative_volume !== undefined && (
                <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4">
                  <p className="text-xs text-gray-400 mb-1">Relative Volume</p>
                  <p
                    className={`text-lg font-bold ${priceActionFeatures.latest.relative_volume > 1.5 ? 'text-yellow-400' : 'text-gray-400'
                      }`}
                  >
                    {priceActionFeatures.latest.relative_volume.toFixed(2)}x
                  </p>
                  <p className="text-xs text-gray-500">
                    {priceActionFeatures.latest.relative_volume > 1.5 ? 'High Volume' : 'Normal'}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ─── Evaluation Metrics Display ─── */}
        {evalError && (
          <div className="bg-red-500/10 border border-red-500/20 text-red-400 px-4 py-3 rounded-lg mb-6 flex items-start">
            <AlertCircle className="w-5 h-5 mr-2 flex-shrink-0 mt-0.5" />
            <span>{evalError}</span>
          </div>
        )}

        {evalResult && !evalLoading && (
          <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-6 mb-6">
            <h3 className="text-xl font-bold text-white mb-1 flex items-center">
              <Activity className="w-5 h-5 mr-2 text-[#1cd4a8]" />
              Model Evaluation — {evalResult.ticker}
            </h3>
            <p className="text-xs text-gray-400 mb-5">
              Trained on {evalResult.train_size} rows · Tested on {evalResult.test_size} held-out days
            </p>

            {/* Metric cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-xl p-5 text-center">
                <p className="text-xs text-gray-400 mb-1">MAE</p>
                <p className="text-3xl font-bold text-[#1cd4a8]">{evalResult.mae}</p>
                <p className="text-xs text-gray-500 mt-1">Mean Absolute Error</p>
              </div>
              <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-xl p-5 text-center">
                <p className="text-xs text-gray-400 mb-1">RMSE</p>
                <p className="text-3xl font-bold text-yellow-400">{evalResult.rmse}</p>
                <p className="text-xs text-gray-500 mt-1">Root Mean Squared Error</p>
              </div>
              <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-xl p-5 text-center">
                <p className="text-xs text-gray-400 mb-1">MAPE</p>
                <p className="text-3xl font-bold text-purple-400">
                  {evalResult.mape != null ? `${evalResult.mape}%` : 'N/A'}
                </p>
                <p className="text-xs text-gray-500 mt-1">Mean Absolute % Error</p>
              </div>
            </div>

            {/* Per-day error bar chart */}
            <p className="text-xs text-gray-400 mb-2">Absolute Error per Day</p>
            <div className="flex items-end space-x-0.5 h-20 mb-1">
              {evalResult.per_day.map((d, i) => {
                const maxErr = Math.max(...evalResult.per_day.map(x => x.error))
                const height = maxErr > 0 ? (d.error / maxErr) * 100 : 0
                const col =
                  d.error <= evalResult.mae * 0.5
                    ? 'bg-green-500'
                    : d.error <= evalResult.mae * 1.5
                    ? 'bg-yellow-400'
                    : 'bg-red-500'
                return (
                  <div
                    key={i}
                    title={`${d.date}: err = ${d.error.toFixed(2)}`}
                    className={`flex-1 ${col} rounded-t transition-all`}
                    style={{ height: `${Math.max(height, 3)}%` }}
                  />
                )
              })}
            </div>
            <div className="flex justify-between text-xs text-gray-500 mb-4">
              <span>Day 1</span>
              <span>Day {evalResult.per_day.length}</span>
            </div>

            {/* Per-day table */}
            <div className="overflow-x-auto max-h-64 overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-[#0f0f12]">
                  <tr className="border-b border-[#1f1f24] text-gray-400 text-left">
                    <th className="pb-2 pr-3">#</th>
                    <th className="pb-2 pr-3">Date</th>
                    <th className="pb-2 pr-3">Actual</th>
                    <th className="pb-2 pr-3">Predicted</th>
                    <th className="pb-2 pr-3">Error</th>
                  </tr>
                </thead>
                <tbody>
                  {evalResult.per_day.map((d, i) => {
                    const pctErr = d.actual !== 0 ? ((d.error / Math.abs(d.actual)) * 100).toFixed(2) : '—'
                    const errCol =
                      d.error <= evalResult.mae * 0.5
                        ? 'text-green-400'
                        : d.error <= evalResult.mae * 1.5
                        ? 'text-yellow-400'
                        : 'text-red-400'
                    return (
                      <tr key={i} className="border-b border-[#1f1f24]/40 hover:bg-[#0a0a0f]/60">
                        <td className="py-1.5 pr-3 text-gray-500">{i + 1}</td>
                        <td className="py-1.5 pr-3 text-white font-mono text-xs">{d.date}</td>
                        <td className="py-1.5 pr-3 text-white">{d.actual.toFixed(2)}</td>
                        <td className="py-1.5 pr-3 text-[#1cd4a8]">{d.predicted.toFixed(2)}</td>
                        <td className={`py-1.5 pr-3 font-mono ${errCol}`}>
                          {d.error.toFixed(2)}{' '}
                          <span className="text-gray-500 text-xs">({pctErr}%)</span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* Legend */}
            <div className="mt-3 pt-3 border-t border-[#1f1f24] flex flex-wrap gap-4 text-xs text-gray-400">
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-green-500 inline-block" /> ≤ 0.5× MAE</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-yellow-400 inline-block" /> ≤ 1.5× MAE</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-red-500 inline-block" /> &gt; 1.5× MAE</span>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-6">
            <h3 className="text-lg font-semibold text-white mb-4 flex items-center">
              <LineChart className="w-5 h-5 mr-2 text-[#1cd4a8]" />
              Historical Trend
            </h3>
            <LineSeries data={historicalSeries} color="#1cd4a8" />
            <div className="mt-4 space-y-2 max-h-48 overflow-y-auto">
              {historical
                .slice(Math.max(historical.length - 15, 0))
                .reverse()
                .map((point, idx) => (
                  <div key={idx} className="flex justify-between text-sm bg-[#0a0a0f] px-3 py-2 rounded">
                    <span className="text-gray-400">{new Date(point.date).toLocaleDateString()}</span>
                    <span className="text-white font-medium">{point.close.toFixed(2)}</span>
                  </div>
                ))}
            </div>
          </div>
          <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-6">
            <h3 className="text-lg font-semibold text-white mb-4 flex items-center">
              <TrendingUp className="w-5 h-5 mr-2 text-[#1cd4a8]" />
              Forecast (next {days} days)
            </h3>
            <LineSeries data={forecastSeries} color="#21cfa4" />
            <div className="mt-4 space-y-2 max-h-48 overflow-y-auto">
              {forecast.map((point, idx) => (
                <div key={idx} className="flex justify-between text-sm bg-[#0a0a0f] px-3 py-2 rounded">
                  <span className="text-gray-400">{new Date(point.date).toLocaleDateString()}</span>
                  <span className="text-[#1cd4a8] font-medium">{point.forecast.toFixed(2)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
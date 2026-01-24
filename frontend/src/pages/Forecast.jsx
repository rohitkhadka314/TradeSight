import React, { useEffect, useMemo, useState } from 'react'
import { LineChart } from 'lucide-react'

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
    <svg viewBox={`0 0 300 ${height}`} className="w-full h-48">
      <defs>
        <linearGradient id={`lineFill-${color}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.25" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>

      <polyline
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
        strokeLinecap="round"
        points={points}
      />

      <polygon
        points={`${points} ${padding + 300 - padding * 2},${height - padding} ${padding},${height - padding}`}
        fill={`url(#lineFill-${color})`}
      />
    </svg>
  )
}

export default function ForecastPage({ token, onLogout }) {
  const [ticker, setTicker] = useState('NEPSE')
  const [tickers, setTickers] = useState([])
  const [days, setDays] = useState(7)
  const [historical, setHistorical] = useState([])
  const [forecast, setForecast] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [usePriceAction, setUsePriceAction] = useState(true)
  const [priceActionFeatures, setPriceActionFeatures] = useState(null)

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
        setTickers(data.tickers || [])
        if (data.tickers && data.tickers.length > 0 && !data.tickers.includes('NEPSE')) {
          setTicker(data.tickers[0])
        }
      } catch (err) {
        console.error('Failed to fetch tickers:', err)
      }
    }

    if (token) {
      fetchTickers()
    }
  }, [token])

  const fetchForecast = async () => {
    if (!token) {
      setError('Not authenticated. Please log in.')
      return
    }

    setLoading(true)
    resetMessages()

    try {
      const url = `${API_BASE}/forecast?ticker=${ticker}&days=${days}&use_price_action=${usePriceAction}`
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

      // Handle partial success (historical + features but no forecast)
      if (data.forecast_error) {
        const featureMsg = usePriceAction && data.price_action_features ?
          ' Historical data and price action features are still available.' :
          ' Historical data is still available.'
        setError(`${data.forecast_error}.${featureMsg}`)
        setMessage('') // Clear success message when there's an error
      } else {
        const featureMsg = usePriceAction && data.price_action_features ? ' (with price action features)' : ''
        setMessage(`Forecast loaded${featureMsg}`)
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  // Removed automatic forecast on ticker change - users must click "Get Forecast" button

  const handleSubmit = (e) => {
    e.preventDefault()

    if (days < 5 || days > 30) {
      setError('Days must be between 5 and 30.')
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

  return (
    <div className="min-h-screen w-full bg-[#0b0b0d] flex items-center justify-center px-4">
      <div className="w-full max-w-5xl bg-[#111115] border border-[#1c1c20] rounded-2xl px-10 py-12 shadow-2xl shadow-black/40">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
          <div className="flex items-center space-x-3">
            <div className="h-12 w-12 rounded-full bg-gradient-to-br from-[#1cd4a8] to-[#17a589] flex items-center justify-center shadow-lg shadow-[#1cd4a8]/40">
              <LineChart className="h-6 w-6 text-white" strokeWidth={2.5} />
            </div>
            <div>
              <h1 className="text-white text-2xl font-bold tracking-tight">Stock Forecast</h1>
              <p className="text-sm text-gray-400 mt-0.5">{ticker} forecast via TimeGPT</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="text-sm text-red-300 hover:text-red-200 border border-red-500/40 hover:border-red-500/60 px-4 py-2 rounded-lg transition-all duration-200 hover:bg-red-500/10"
          >
            Logout
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-wrap items-center gap-4 mb-8">
          <div className="flex items-center space-x-3">
            <label className="text-gray-300 text-sm font-medium">Ticker</label>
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

          <div className="flex items-center space-x-3">
            <label className="text-gray-300 text-sm font-medium">Days to forecast</label>

            <input
              type="number"
              min={5}
              max={30}
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="w-20 rounded-lg bg-[#0f0f12] border border-[#1f1f24] text-white px-4 py-2.5 focus:border-[#1cd4a8] focus:outline-none focus:ring-2 focus:ring-[#1cd4a8]/20 transition-all"
            />
          </div>

          <div className="flex items-center space-x-2 bg-[#0f0f12]/50 px-3 py-2 rounded-lg border border-[#1f1f24]">
            <input
              type="checkbox"
              id="price-action-toggle"
              checked={usePriceAction}
              onChange={(e) => setUsePriceAction(e.target.checked)}
              className="w-4 h-4 rounded bg-[#0f0f12] border-[#1f1f24] text-[#1cd4a8] focus:ring-[#1cd4a8] focus:ring-offset-0 cursor-pointer"
            />
            <label htmlFor="price-action-toggle" className="text-gray-300 text-sm cursor-pointer select-none">
              Include Price Action in Forecast
            </label>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="bg-gradient-to-r from-[#21cfa4] to-[#17a589] hover:from-[#1bc39a] hover:to-[#159178] disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold px-6 py-2.5 rounded-lg transition-all duration-200 shadow-lg shadow-[#21cfa4]/25 hover:shadow-[#21cfa4]/40 hover:scale-105 active:scale-95"
          >
            {loading ? (
              <span className="flex items-center space-x-2">
                <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <span>Loading...</span>
              </span>
            ) : 'Get Forecast'}
          </button>

          {message && <span className="text-sm text-emerald-400 font-medium bg-emerald-400/10 px-3 py-1.5 rounded-lg border border-emerald-400/20">{message}</span>}
          {error && <span className="text-sm text-red-400 font-medium bg-red-400/10 px-3 py-1.5 rounded-lg border border-red-400/20">{error}</span>}
        </form>

        {/* Price Action Features Display - Show whenever available */}
        {priceActionFeatures && priceActionFeatures.latest && (
          <div className="mb-8 bg-gradient-to-br from-[#1cd4a8]/10 via-[#1cd4a8]/5 to-transparent border-2 border-[#1cd4a8]/30 rounded-2xl p-6 shadow-xl shadow-[#1cd4a8]/10">
            <h2 className="text-white text-xl font-bold mb-5 flex items-center">
              <span className="inline-block w-2.5 h-2.5 bg-[#1cd4a8] rounded-full mr-3 animate-pulse shadow-lg shadow-[#1cd4a8]/50"></span>
              Price Action Features - Latest Values
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {/* Candlestick Patterns */}
              {priceActionFeatures.latest.CDLDOJI !== undefined && priceActionFeatures.latest.CDLDOJI !== 0 && (
                <div className="bg-[#0f0f12]/90 rounded-xl p-4 border border-[#1f1f24] hover:border-[#1cd4a8]/40 transition-all duration-200 hover:shadow-lg hover:shadow-[#1cd4a8]/10">
                  <div className="text-xs text-gray-400 mb-2 font-medium uppercase tracking-wide">Doji Pattern</div>
                  <div className={`text-lg font-bold ${priceActionFeatures.latest.CDLDOJI > 0 ? 'text-green-400' : 'text-red-400'}`}>
                    {priceActionFeatures.latest.CDLDOJI > 0 ? 'Bullish' : 'Bearish'}
                  </div>
                </div>
              )}

              {priceActionFeatures.latest.CDLHAMMER !== undefined && priceActionFeatures.latest.CDLHAMMER !== 0 && (
                <div className="bg-[#0f0f12]/90 rounded-xl p-4 border border-[#1f1f24] hover:border-[#1cd4a8]/40 transition-all duration-200 hover:shadow-lg hover:shadow-[#1cd4a8]/10">
                  <div className="text-xs text-gray-400 mb-2 font-medium uppercase tracking-wide">Hammer</div>
                  <div className="text-lg font-bold text-green-400">Bullish Reversal</div>
                </div>
              )}

              {priceActionFeatures.latest.CDLSHOOTINGSTAR !== undefined && priceActionFeatures.latest.CDLSHOOTINGSTAR !== 0 && (
                <div className="bg-[#0f0f12]/90 rounded-xl p-4 border border-[#1f1f24] hover:border-[#1cd4a8]/40 transition-all duration-200 hover:shadow-lg hover:shadow-[#1cd4a8]/10">
                  <div className="text-xs text-gray-400 mb-2 font-medium uppercase tracking-wide">Shooting Star</div>
                  <div className="text-lg font-bold text-red-400">Bearish Reversal</div>
                </div>
              )}

              {priceActionFeatures.latest.CDLENGULFING !== undefined && priceActionFeatures.latest.CDLENGULFING !== 0 && (
                <div className="bg-[#0f0f12]/90 rounded-xl p-4 border border-[#1f1f24] hover:border-[#1cd4a8]/40 transition-all duration-200 hover:shadow-lg hover:shadow-[#1cd4a8]/10">
                  <div className="text-xs text-gray-400 mb-2 font-medium uppercase tracking-wide">Engulfing</div>
                  <div className={`text-lg font-bold ${priceActionFeatures.latest.CDLENGULFING > 0 ? 'text-green-400' : 'text-red-400'}`}>
                    {priceActionFeatures.latest.CDLENGULFING > 0 ? 'Bullish' : 'Bearish'}
                  </div>
                </div>
              )}

              {/* Momentum Indicators */}
              {priceActionFeatures.latest.RSI !== undefined && (
                <div className="bg-[#0f0f12]/90 rounded-xl p-4 border border-[#1f1f24] hover:border-[#1cd4a8]/40 transition-all duration-200 hover:shadow-lg hover:shadow-[#1cd4a8]/10">
                  <div className="text-xs text-gray-400 mb-2 font-medium uppercase tracking-wide">RSI (14)</div>
                  <div className={`text-lg font-bold ${priceActionFeatures.latest.RSI > 70 ? 'text-red-400' :
                    priceActionFeatures.latest.RSI < 30 ? 'text-green-400' :
                      'text-yellow-400'
                    }`}>
                    {priceActionFeatures.latest.RSI.toFixed(2)}
                  </div>
                  <div className="text-xs text-gray-500 mt-1.5 font-medium">
                    {priceActionFeatures.latest.RSI > 70 ? 'Overbought' :
                      priceActionFeatures.latest.RSI < 30 ? 'Oversold' : 'Neutral'}
                  </div>
                </div>
              )}

              {priceActionFeatures.latest.MACD_hist !== undefined && (
                <div className="bg-[#0f0f12]/90 rounded-xl p-4 border border-[#1f1f24] hover:border-[#1cd4a8]/40 transition-all duration-200 hover:shadow-lg hover:shadow-[#1cd4a8]/10">
                  <div className="text-xs text-gray-400 mb-2 font-medium uppercase tracking-wide">MACD Histogram</div>
                  <div className={`text-lg font-bold ${priceActionFeatures.latest.MACD_hist > 0 ? 'text-green-400' : 'text-red-400'}`}>
                    {priceActionFeatures.latest.MACD_hist.toFixed(2)}
                  </div>
                  <div className="text-xs text-gray-500 mt-1.5 font-medium">
                    {priceActionFeatures.latest.MACD_hist > 0 ? 'Bullish Momentum' : 'Bearish Momentum'}
                  </div>
                </div>
              )}

              {/* Volatility */}
              {priceActionFeatures.latest.ATR_pct !== undefined && (
                <div className="bg-[#0f0f12]/90 rounded-xl p-4 border border-[#1f1f24] hover:border-[#1cd4a8]/40 transition-all duration-200 hover:shadow-lg hover:shadow-[#1cd4a8]/10">
                  <div className="text-xs text-gray-400 mb-2 font-medium uppercase tracking-wide">ATR %</div>
                  <div className="text-lg font-bold text-purple-400">
                    {priceActionFeatures.latest.ATR_pct.toFixed(2)}%
                  </div>
                  <div className="text-xs text-gray-500 mt-1.5 font-medium">Volatility</div>
                </div>
              )}

              {priceActionFeatures.latest.BB_pctB !== undefined && (
                <div className="bg-[#0f0f12]/90 rounded-xl p-4 border border-[#1f1f24] hover:border-[#1cd4a8]/40 transition-all duration-200 hover:shadow-lg hover:shadow-[#1cd4a8]/10">
                  <div className="text-xs text-gray-400 mb-2 font-medium uppercase tracking-wide">Bollinger %B</div>
                  <div className={`text-lg font-bold ${priceActionFeatures.latest.BB_pctB > 1 ? 'text-red-400' :
                    priceActionFeatures.latest.BB_pctB < 0 ? 'text-green-400' :
                      'text-yellow-400'
                    }`}>
                    {priceActionFeatures.latest.BB_pctB.toFixed(2)}
                  </div>
                  <div className="text-xs text-gray-500 mt-1.5 font-medium">
                    {priceActionFeatures.latest.BB_pctB > 1 ? 'Above Upper Band' :
                      priceActionFeatures.latest.BB_pctB < 0 ? 'Below Lower Band' : 'Within Bands'}
                  </div>
                </div>
              )}

              {/* Support/Resistance Proxies */}
              {priceActionFeatures.latest.dist_SMA_20 !== undefined && (
                <div className="bg-[#0f0f12]/90 rounded-xl p-4 border border-[#1f1f24] hover:border-[#1cd4a8]/40 transition-all duration-200 hover:shadow-lg hover:shadow-[#1cd4a8]/10">
                  <div className="text-xs text-gray-400 mb-2 font-medium uppercase tracking-wide">Distance from SMA(20)</div>
                  <div className={`text-lg font-bold ${priceActionFeatures.latest.dist_SMA_20 > 0 ? 'text-green-400' : 'text-red-400'}`}>
                    {priceActionFeatures.latest.dist_SMA_20 > 0 ? '+' : ''}{priceActionFeatures.latest.dist_SMA_20.toFixed(2)}%
                  </div>
                </div>
              )}

              {priceActionFeatures.latest.dist_SMA_50 !== undefined && (
                <div className="bg-[#0f0f12]/90 rounded-xl p-4 border border-[#1f1f24] hover:border-[#1cd4a8]/40 transition-all duration-200 hover:shadow-lg hover:shadow-[#1cd4a8]/10">
                  <div className="text-xs text-gray-400 mb-2 font-medium uppercase tracking-wide">Distance from SMA(50)</div>
                  <div className={`text-lg font-bold ${priceActionFeatures.latest.dist_SMA_50 > 0 ? 'text-green-400' : 'text-red-400'}`}>
                    {priceActionFeatures.latest.dist_SMA_50 > 0 ? '+' : ''}{priceActionFeatures.latest.dist_SMA_50.toFixed(2)}%
                  </div>
                </div>
              )}

              {priceActionFeatures.latest.relative_volume !== undefined && (
                <div className="bg-[#0f0f12]/90 rounded-xl p-4 border border-[#1f1f24] hover:border-[#1cd4a8]/40 transition-all duration-200 hover:shadow-lg hover:shadow-[#1cd4a8]/10">
                  <div className="text-xs text-gray-400 mb-2 font-medium uppercase tracking-wide">Relative Volume</div>
                  <div className={`text-lg font-bold ${priceActionFeatures.latest.relative_volume > 1.5 ? 'text-yellow-400' : 'text-gray-400'}`}>
                    {priceActionFeatures.latest.relative_volume.toFixed(2)}x
                  </div>
                  <div className="text-xs text-gray-500 mt-1.5 font-medium">
                    {priceActionFeatures.latest.relative_volume > 1.5 ? 'High Volume' : 'Normal'}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        <div className="grid md:grid-cols-2 gap-6">
          <div className="bg-[#0f0f12] border border-[#1f1f24] hover:border-[#1cd4a8]/20 rounded-2xl p-5 transition-all duration-200 shadow-lg">
            <h2 className="text-white text-lg font-bold mb-4 flex items-center">
              <span className="inline-block w-1.5 h-1.5 bg-[#21cfa4] rounded-full mr-2"></span>
              Historical Trend
            </h2>
            <LineSeries data={historicalSeries.slice(-120)} color="#21cfa4" />
            <div className="max-h-48 overflow-y-auto text-sm text-gray-300 space-y-1.5 mt-4 pr-2 custom-scrollbar">
              {historical
                .slice(Math.max(historical.length - 15, 0))
                .reverse()
                .map((point, idx) => (
                  <div key={`${point.date}-${idx}`} className="flex justify-between items-center py-1 px-2 rounded hover:bg-[#1f1f24]/50 transition-colors">
                    <span className="text-gray-400">{new Date(point.date).toLocaleDateString()}</span>
                    <span className="text-emerald-400 font-semibold">{point.close.toFixed(2)}</span>
                  </div>
                ))}
            </div>
          </div>

          <div className="bg-[#0f0f12] border border-[#1f1f24] hover:border-[#1cd4a8]/20 rounded-2xl p-5 transition-all duration-200 shadow-lg">
            <h2 className="text-white text-lg font-bold mb-4 flex items-center">
              <span className="inline-block w-1.5 h-1.5 bg-[#4ade80] rounded-full mr-2"></span>
              Forecast (next {days} days)
            </h2>
            <LineSeries data={forecastSeries} color="#4ade80" />
            <div className="max-h-48 overflow-y-auto text-sm text-gray-300 space-y-1.5 mt-4 pr-2 custom-scrollbar">
              {forecast.map((point, idx) => (
                <div key={`${point.date}-${idx}`} className="flex justify-between items-center py-1 px-2 rounded hover:bg-[#1f1f24]/50 transition-colors">
                  <span className="text-gray-400">{new Date(point.date).toLocaleDateString()}</span>
                  <span className="text-emerald-400 font-semibold">{point.forecast.toFixed(2)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

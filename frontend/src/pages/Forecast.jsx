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
      const res = await fetch(`${API_BASE}/forecast?ticker=${ticker}&days=${days}`, {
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
      setMessage('Forecast loaded')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (ticker) {
      fetchForecast()
    }
  }, [ticker])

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
        <div className="flex justify-between items-center mb-8">
          <div className="flex items-center space-x-3">
            <div className="h-12 w-12 rounded-full bg-[#1cd4a8] flex items-center justify-center shadow-lg shadow-[#1cd4a8]/30">
              <LineChart className="h-6 w-6 text-[#0b0b0d]" strokeWidth={2.2} />
            </div>
            <div>
              <h1 className="text-white text-2xl font-semibold">Stock Forecast</h1>
              <p className="text-sm text-gray-400">{ticker} forecast via TimeGPT</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="text-sm text-red-300 hover:text-red-200 border border-red-500/40 px-3 py-2 rounded-lg transition"
          >
            Logout
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-wrap items-center gap-3 mb-6">
          <div className="flex items-center space-x-3">
            <label className="text-gray-300 text-sm">Ticker</label>
            <select
              value={ticker}
              onChange={(e) => setTicker(e.target.value)}
              className="rounded-lg bg-[#0f0f12] border border-[#1f1f24] text-white px-3 py-2 focus:border-[#1cd4a8] focus:outline-none transition"
            >
              {tickers.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center space-x-3">
            <label className="text-gray-300 text-sm">Days to forecast</label>

            <input
              type="number"
              min={5}
              max={30}
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="w-20 rounded-lg bg-[#0f0f12] border border-[#1f1f24] text-white px-3 py-2 focus:border-[#1cd4a8] focus:outline-none transition"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="bg-[#21cfa4] hover:bg-[#1bc39a] disabled:opacity-60 text-white font-semibold px-4 py-2 rounded-lg transition"
          >
            {loading ? 'Loading...' : 'Refresh'}
          </button>

          {message && <span className="text-sm text-emerald-400">{message}</span>}
          {error && <span className="text-sm text-red-400">{error}</span>}
        </form>

        <div className="grid md:grid-cols-2 gap-4">
          <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-4">
            <h2 className="text-white text-lg font-semibold mb-3">Historical Trend</h2>
            <LineSeries data={historicalSeries.slice(-120)} color="#21cfa4" />
            <div className="max-h-48 overflow-y-auto text-sm text-gray-300 space-y-1 mt-3">
              {historical
                .slice(Math.max(historical.length - 15, 0))
                .reverse()
                .map((point, idx) => (
                  <div key={`${point.date}-${idx}`} className="flex justify-between">
                    <span>{new Date(point.date).toLocaleDateString()}</span>
                    <span className="text-emerald-300">{point.close.toFixed(2)}</span>
                  </div>
                ))}
            </div>
          </div>

          <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-4">
            <h2 className="text-white text-lg font-semibold mb-3">
              Forecast (next {days} days)
            </h2>
            <LineSeries data={forecastSeries} color="#4ade80" />
            <div className="max-h-48 overflow-y-auto text-sm text-gray-300 space-y-1 mt-3">
              {forecast.map((point, idx) => (
                <div key={`${point.date}-${idx}`} className="flex justify-between">
                  <span>{new Date(point.date).toLocaleDateString()}</span>
                  <span className="text-emerald-300">{point.forecast.toFixed(2)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Newspaper, TrendingUp, TrendingDown, Minus, RefreshCw,
  AlertCircle, CheckCircle, ExternalLink, Zap, ChevronRight,
  BarChart3, Shield, Cpu
} from 'lucide-react'

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'

const SENTIMENT_CONFIG = {
  Bullish:  { color: '#22c55e', bg: 'rgba(34,197,94,0.12)',  border: 'rgba(34,197,94,0.3)',  icon: TrendingUp,  label: 'Bullish'  },
  Bearish:  { color: '#ef4444', bg: 'rgba(239,68,68,0.12)',  border: 'rgba(239,68,68,0.3)',  icon: TrendingDown, label: 'Bearish' },
  Neutral:  { color: '#f59e0b', bg: 'rgba(245,158,11,0.12)', border: 'rgba(245,158,11,0.3)', icon: Minus,       label: 'Neutral'  },
}

const CONFIDENCE_COLOR = { High: '#22c55e', Medium: '#f59e0b', Low: '#ef4444' }

const SOURCES = [
  { name: 'Sharesansar',  url: 'https://www.sharesansar.com', color: '#1cd4a8' },
  { name: 'Mero Lagani',  url: 'https://merolagani.com',      color: '#7c3aed' },
  { name: 'Nepse Alpha',  url: 'https://nepsealpha.com',      color: '#f59e0b' },
]

function SentimentBadge({ sentiment, size = 'lg' }) {
  const cfg = SENTIMENT_CONFIG[sentiment] || SENTIMENT_CONFIG.Neutral
  const Icon = cfg.icon
  const isLg = size === 'lg'
  return (
    <div
      className="flex items-center gap-2 rounded-full font-bold"
      style={{
        background: cfg.bg,
        border: `1px solid ${cfg.border}`,
        color: cfg.color,
        padding: isLg ? '8px 20px' : '4px 12px',
        fontSize: isLg ? '1rem' : '0.75rem',
      }}
    >
      <Icon size={isLg ? 18 : 12} />
      {cfg.label}
    </div>
  )
}

function SectorCard({ sector, sentiment, reason }) {
  const cfg = SENTIMENT_CONFIG[sentiment] || SENTIMENT_CONFIG.Neutral
  return (
    <div
      className="rounded-xl p-4 transition-all hover:scale-[1.02]"
      style={{ background: '#0f0f15', border: `1px solid ${cfg.border}` }}
    >
      <div className="flex items-center justify-between mb-2">
        <span className="font-semibold text-white text-sm">{sector}</span>
        <SentimentBadge sentiment={sentiment} size="sm" />
      </div>
      <p className="text-xs text-gray-400 leading-relaxed">{reason}</p>
    </div>
  )
}

export default function NewsAnalysis({ token }) {
  const navigate = useNavigate()
  const [loading, setLoading]   = useState(false)
  const [result,  setResult]    = useState(null)
  const [error,   setError]     = useState('')
  const [lastFetched, setLastFetched] = useState(null)

  const fetchAnalysis = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`${API_BASE}/news/analyze`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({}),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.detail || 'Analysis failed')
      setResult(data)
      setLastFetched(new Date())
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const sentCfg = result ? (SENTIMENT_CONFIG[result.overall_sentiment] || SENTIMENT_CONFIG.Neutral) : null

  return (
    <div className="min-h-screen text-white" style={{ background: 'linear-gradient(135deg,#07070d 0%,#0d0d14 50%,#07070d 100%)' }}>

      {/* ── Header ── */}
      <div className="sticky top-0 z-50 border-b" style={{ background: 'rgba(7,7,13,0.9)', backdropFilter: 'blur(12px)', borderColor: '#1a1a24' }}>
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center shadow-lg" style={{ background: 'linear-gradient(135deg,#1cd4a8,#15a67e)', boxShadow: '0 0 20px rgba(28,212,168,0.3)' }}>
              <Newspaper size={20} className="text-black" />
            </div>
            <div>
              <h1 className="text-xl font-bold" style={{ background: 'linear-gradient(90deg,#1cd4a8,#15e6b1)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                NEPSE Market Intelligence
              </h1>
              <p className="text-xs text-gray-500">Powered by Groq · Llama 3.3 70B</p>
            </div>
          </div>
          <button
            onClick={() => navigate('/forecast')}
            className="text-sm text-gray-400 hover:text-white transition-colors flex items-center gap-1"
          >
            ← Back to Forecast
          </button>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 py-8">

        {/* ── Hero CTA ── */}
        <div
          className="rounded-2xl p-8 mb-8 text-center relative overflow-hidden"
          style={{ background: 'linear-gradient(135deg,rgba(28,212,168,0.08),rgba(21,166,126,0.04))', border: '1px solid rgba(28,212,168,0.2)' }}
        >
          {/* Glow effect */}
          <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse at 50% 0%,rgba(28,212,168,0.12) 0%,transparent 70%)' }} />
          
          <div className="relative">
            <div className="flex justify-center gap-2 mb-4 flex-wrap">
              {SOURCES.map(s => (
                <div key={s.name} className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full" style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: s.color }}>
                  <div className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: s.color }} />
                  {s.name}
                </div>
              ))}
            </div>
            <h2 className="text-2xl font-bold text-white mb-2">Real-Time NEPSE Analysis</h2>
            <p className="text-gray-400 text-sm mb-6 max-w-md mx-auto">
              Our AI agent scrapes Sharesansar, Mero Lagani, and Nepse Alpha simultaneously,
              then synthesizes a comprehensive market intelligence report in seconds.
            </p>
            <button
              id="news-analyze-btn"
              onClick={fetchAnalysis}
              disabled={loading}
              className="inline-flex items-center gap-2 px-8 py-3.5 rounded-xl font-bold text-black transition-all disabled:opacity-60 disabled:cursor-not-allowed"
              style={{
                background: loading ? '#0d9e7a' : 'linear-gradient(135deg,#1cd4a8,#15a67e)',
                boxShadow: loading ? 'none' : '0 0 30px rgba(28,212,168,0.4)',
              }}
            >
              {loading ? (
                <>
                  <RefreshCw size={18} className="animate-spin" />
                  Scraping & Analyzing…
                </>
              ) : (
                <>
                  <Cpu size={18} />
                  {result ? 'Refresh Analysis' : 'Analyze NEPSE Market'}
                </>
              )}
            </button>
            {lastFetched && !loading && (
              <p className="text-xs text-gray-500 mt-3">
                Last updated: {lastFetched.toLocaleTimeString()}
              </p>
            )}
          </div>
        </div>

        {/* ── Error ── */}
        {error && (
          <div className="flex items-start gap-3 p-4 rounded-xl mb-6" style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)' }}>
            <AlertCircle size={18} className="text-red-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-red-400 font-medium text-sm">Analysis Failed</p>
              <p className="text-red-300/70 text-xs mt-0.5">{error}</p>
            </div>
          </div>
        )}

        {/* ── Loading Skeleton ── */}
        {loading && (
          <div className="space-y-4 animate-pulse">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-24 rounded-xl" style={{ background: '#0f0f15' }} />
            ))}
          </div>
        )}

        {/* ── Results ── */}
        {result && !loading && (
          <div className="space-y-6">

            {/* Overall Sentiment Hero */}
            <div
              className="rounded-2xl p-6"
              style={{ background: `linear-gradient(135deg,${sentCfg.bg},rgba(7,7,13,0.8))`, border: `1px solid ${sentCfg.border}` }}
            >
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div className="flex-1">
                  <p className="text-xs text-gray-400 uppercase tracking-widest mb-2">Overall Market Sentiment</p>
                  <div className="flex items-center gap-3 mb-4">
                    <SentimentBadge sentiment={result.overall_sentiment} />
                    <span className="text-xs px-2 py-1 rounded-full font-semibold" style={{ color: CONFIDENCE_COLOR[result.confidence], background: `${CONFIDENCE_COLOR[result.confidence]}18`, border: `1px solid ${CONFIDENCE_COLOR[result.confidence]}40` }}>
                      {result.confidence} Confidence
                    </span>
                  </div>
                  <p className="text-gray-300 text-sm leading-relaxed">{result.market_summary}</p>
                </div>
                {/* Sources tag */}
                <div className="shrink-0">
                  <p className="text-xs text-gray-500 mb-2">Sources analyzed</p>
                  <div className="space-y-1">
                    {result.sources_scraped.map(s => (
                      <div key={s} className="flex items-center gap-1.5 text-xs text-green-400">
                        <CheckCircle size={11} />
                        {s}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Key Points + Recommendation */}
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
              {/* Key Points */}
              <div className="lg:col-span-3 rounded-2xl p-6" style={{ background: '#0f0f15', border: '1px solid #1a1a24' }}>
                <h3 className="font-bold text-white mb-4 flex items-center gap-2">
                  <BarChart3 size={16} className="text-[#1cd4a8]" />
                  Key Market Insights
                </h3>
                <ul className="space-y-3">
                  {result.key_points.map((pt, i) => (
                    <li key={i} className="flex items-start gap-3 text-sm text-gray-300">
                      <span className="mt-0.5 w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-xs font-bold text-black" style={{ background: 'linear-gradient(135deg,#1cd4a8,#15a67e)' }}>
                        {i + 1}
                      </span>
                      <span className="leading-relaxed">{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Recommendation + Top Movers */}
              <div className="lg:col-span-2 space-y-4">
                <div className="rounded-2xl p-6" style={{ background: 'rgba(28,212,168,0.06)', border: '1px solid rgba(28,212,168,0.2)' }}>
                  <h3 className="font-bold text-white mb-3 flex items-center gap-2">
                    <Zap size={16} className="text-[#1cd4a8]" />
                    AI Recommendation
                  </h3>
                  <p className="text-sm text-gray-300 leading-relaxed">{result.recommendation}</p>
                </div>

                {result.top_movers?.length > 0 && (
                  <div className="rounded-2xl p-6" style={{ background: '#0f0f15', border: '1px solid #1a1a24' }}>
                    <h3 className="font-bold text-white mb-3 flex items-center gap-2">
                      <TrendingUp size={16} className="text-[#1cd4a8]" />
                      Top Mentioned
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {result.top_movers.map(t => (
                        <span key={t} className="text-xs px-3 py-1.5 rounded-full font-semibold" style={{ background: 'rgba(28,212,168,0.1)', border: '1px solid rgba(28,212,168,0.25)', color: '#1cd4a8' }}>
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Sector Outlook */}
            {result.sector_outlook?.length > 0 && (
              <div className="rounded-2xl p-6" style={{ background: '#0f0f15', border: '1px solid #1a1a24' }}>
                <h3 className="font-bold text-white mb-4 flex items-center gap-2">
                  <Shield size={16} className="text-[#1cd4a8]" />
                  Sector Outlook
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {result.sector_outlook.map((s, i) => (
                    <SectorCard key={i} {...s} />
                  ))}
                </div>
              </div>
            )}

            {/* Source Links */}
            <div className="rounded-2xl p-5" style={{ background: '#0a0a10', border: '1px solid #1a1a24' }}>
              <p className="text-xs text-gray-500 mb-3 uppercase tracking-widest">Data Sources</p>
              <div className="flex flex-wrap gap-3">
                {SOURCES.map(s => (
                  <a
                    key={s.name}
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 text-xs transition-opacity hover:opacity-80"
                    style={{ color: s.color }}
                  >
                    <ExternalLink size={11} />
                    {s.name}
                  </a>
                ))}
              </div>
            </div>

          </div>
        )}
      </div>
    </div>
  )
}

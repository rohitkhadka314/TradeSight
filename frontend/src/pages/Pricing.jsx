import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Crown, Zap, Check, X, ArrowLeft, Sparkles, Lock,
  TrendingUp, BarChart2, FileText, Activity, PieChart,
  Layers, FlaskConical, Star,
} from 'lucide-react'
import { useSubscription } from '../SubscriptionContext'

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'

const FEATURES = [
  { key: 'forecast',   icon: <TrendingUp size={15} />,  label: 'Stock Forecasting',          normal: true,  pro: true,  premium: true  },
  { key: 'risk',       icon: <Activity size={15} />,    label: 'Risk Analysis',               normal: true,  pro: true,  premium: true  },
  { key: 'articles',   icon: <FileText size={15} />,    label: 'News & Articles',             normal: true,  pro: true,  premium: true  },
  { key: 'trending',   icon: <BarChart2 size={15} />,   label: 'Trending Stocks',             normal: true,  pro: true,  premium: true  },
  { key: 'quantile',   icon: <Layers size={15} />,      label: 'Quantile Forecasting',        normal: false, pro: true,  premium: true  },
  { key: 'portfolio',  icon: <PieChart size={15} />,    label: 'Portfolio Analytics',         normal: false, pro: true,  premium: true  },
  { key: 'backtest',   icon: <FlaskConical size={15} />,label: 'Strategy Backtesting',        normal: false, pro: false, premium: true  },
  { key: 'evaluation', icon: <Star size={15} />,        label: 'Model Evaluation Metrics',    normal: false, pro: false, premium: true  },
]

const PLANS = [
  {
    key: 'normal',
    name: 'Normal',
    tagline: 'Get started for free',
    price: 'Free',
    period: 'forever',
    color: '#1cd4a8',
    glow: 'rgba(28,212,168,0.18)',
    border: '#1cd4a8',
    icon: <Sparkles size={22} />,
    badge: null,
  },
  {
    key: 'pro',
    name: 'Pro',
    tagline: 'For serious traders',
    price: 'NPR 999',
    period: 'per month',
    color: '#7c3aed',
    glow: 'rgba(124,58,237,0.22)',
    border: '#7c3aed',
    icon: <Zap size={22} />,
    badge: 'Most Popular',
  },
  {
    key: 'premium',
    name: 'Premium',
    tagline: 'Everything, unleashed',
    price: 'NPR 2,499',
    period: 'per month',
    color: '#f59e0b',
    glow: 'rgba(245,158,11,0.22)',
    border: '#f59e0b',
    icon: <Crown size={22} />,
    badge: 'Best Value',
  },
]

export default function Pricing() {
  const navigate = useNavigate()
  const { user, updateTier } = useSubscription()
  const [activating, setActivating] = useState(null)
  const [message, setMessage] = useState(null)

  const handleActivate = async (tier) => {
    if (user?.subscription_tier === tier) return
    setActivating(tier)
    setMessage(null)
    const { success, error } = await updateTier(tier)
    setActivating(null)
    if (success) {
      setMessage({ type: 'success', text: `You are now on the ${tier.charAt(0).toUpperCase() + tier.slice(1)} plan! 🎉` })
    } else {
      setMessage({ type: 'error', text: error || 'Something went wrong.' })
    }
  }

  const currentTier = user?.subscription_tier ?? 'normal'

  return (
    <div style={{
      minHeight: '100vh',
      background: 'radial-gradient(ellipse at top, #0f0f18 0%, #0b0b0d 60%)',
      color: '#fff',
      fontFamily: "'Inter', sans-serif",
      padding: '0 1.5rem 5rem',
    }}>
      {/* Top bar */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: '1rem',
        padding: '1.5rem 0', maxWidth: '1100px', margin: '0 auto',
      }}>
        <button
          onClick={() => navigate(-1)}
          style={{
            background: '#1c1c22', border: '1px solid #2a2a32',
            borderRadius: '0.6rem', padding: '0.5rem 1rem',
            color: '#9ca3af', cursor: 'pointer', display: 'flex',
            alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem',
            transition: 'border-color 0.2s',
          }}
          onMouseEnter={e => e.currentTarget.style.borderColor = '#1cd4a8'}
          onMouseLeave={e => e.currentTarget.style.borderColor = '#2a2a32'}
        >
          <ArrowLeft size={14} /> Back
        </button>
        <div style={{ flex: 1 }} />
        {user && (
          <div style={{
            background: '#1c1c22', border: '1px solid #2a2a32',
            borderRadius: '999px', padding: '0.4rem 1rem',
            fontSize: '0.8rem', color: '#9ca3af',
          }}>
            Signed in as{' '}
            <strong style={{ color: '#e5e7eb' }}>{user.username}</strong>
          </div>
        )}
      </div>

      {/* Tier Status Banner */}
      {currentTier === 'pro' && (
        <div style={{
          maxWidth: '1100px', margin: '0 auto 1.5rem',
          background: 'rgba(124,58,237,0.08)',
          border: '1px solid rgba(124,58,237,0.35)',
          borderRadius: '0.85rem',
          padding: '0.75rem 1.25rem',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          gap: '1rem', flexWrap: 'wrap',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <Zap size={15} style={{ color: '#7c3aed', flexShrink: 0 }} />
            <span style={{ color: '#c4b5fd', fontSize: '0.875rem', fontWeight: 500 }}>
              You're on <strong style={{ color: '#a78bfa' }}>Pro</strong> — want to unlock Backtesting &amp; Model Evaluation?
            </span>
          </div>
          <button
            onClick={() => {
              const card = document.getElementById('plan-premium')
              if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' })
            }}
            style={{
              background: 'rgba(124,58,237,0.2)', border: '1px solid rgba(124,58,237,0.5)',
              borderRadius: '0.5rem', padding: '0.35rem 0.9rem',
              color: '#a78bfa', fontSize: '0.78rem', fontWeight: 600,
              cursor: 'pointer', whiteSpace: 'nowrap', transition: 'background 0.2s',
            }}
            onMouseEnter={e => e.currentTarget.style.background = 'rgba(124,58,237,0.35)'}
            onMouseLeave={e => e.currentTarget.style.background = 'rgba(124,58,237,0.2)'}
          >
            See Premium ↓
          </button>
        </div>
      )}

      {currentTier === 'premium' && (
        <div style={{
          maxWidth: '1100px', margin: '0 auto 1.5rem',
          background: 'rgba(245,158,11,0.07)',
          border: '1px solid rgba(245,158,11,0.3)',
          borderRadius: '0.85rem',
          padding: '0.75rem 1.25rem',
          display: 'flex', alignItems: 'center', gap: '0.6rem',
        }}>
          <Crown size={15} style={{ color: '#f59e0b', flexShrink: 0 }} />
          <span style={{ color: '#fcd34d', fontSize: '0.875rem', fontWeight: 500 }}>
            You are on <strong style={{ color: '#fbbf24' }}>Premium</strong> — you have full access to all features.
          </span>
        </div>
      )}

      {/* Hero */}
      <div style={{ textAlign: 'center', maxWidth: '680px', margin: '0 auto 4rem', padding: '2rem 0 0' }}>
        <div style={{
          display: 'inline-flex', alignItems: 'center', gap: '0.5rem',
          background: 'rgba(28,212,168,0.1)', border: '1px solid rgba(28,212,168,0.3)',
          borderRadius: '999px', padding: '0.35rem 1rem',
          color: '#1cd4a8', fontSize: '0.78rem', fontWeight: 600,
          letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: '1.5rem',
        }}>
          <Crown size={13} /> Subscription Plans
        </div>
        <h1 style={{
          fontSize: 'clamp(2rem, 4vw, 3rem)', fontWeight: 800,
          background: 'linear-gradient(135deg, #fff 30%, #9ca3af)',
          WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
          marginBottom: '1rem', lineHeight: 1.2,
        }}>
          Choose Your TradeSight Plan
        </h1>
        <p style={{ color: '#6b7280', fontSize: '1.05rem', lineHeight: 1.7 }}>
          Start free and upgrade as you grow. Unlock advanced forecasting tools,
          portfolio analytics, and more — built for Nepal's stock market.
        </p>

        {message && (
          <div style={{
            marginTop: '1.5rem',
            padding: '0.9rem 1.2rem',
            borderRadius: '0.75rem',
            background: message.type === 'success' ? 'rgba(28,212,168,0.12)' : 'rgba(239,68,68,0.12)',
            border: `1px solid ${message.type === 'success' ? 'rgba(28,212,168,0.4)' : 'rgba(239,68,68,0.4)'}`,
            color: message.type === 'success' ? '#1cd4a8' : '#f87171',
            fontSize: '0.9rem', fontWeight: 500,
          }}>
            {message.text}
          </div>
        )}
      </div>

      {/* Plan cards */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
        gap: '1.5rem',
        maxWidth: '1100px',
        margin: '0 auto 4rem',
      }}>
        {PLANS.map((plan) => {
          const isActive = currentTier === plan.key
          const isActivating = activating === plan.key

          return (
            <div
              key={plan.key}
              id={`plan-${plan.key}`}
              style={{
                background: isActive
                  ? `linear-gradient(160deg, ${plan.color}12, #111115)`
                  : '#111115',
                border: `1px solid ${isActive ? plan.border + '88' : '#1c1c22'}`,
                borderRadius: '1.5rem',
                padding: '2rem 1.75rem',
                position: 'relative',
                overflow: 'hidden',
                boxShadow: isActive ? `0 0 50px ${plan.glow}` : 'none',
                transition: 'transform 0.2s, box-shadow 0.2s, border-color 0.2s',
                cursor: isActive ? 'default' : 'default',
              }}
              onMouseEnter={e => {
                if (!isActive) {
                  e.currentTarget.style.transform = 'translateY(-4px)'
                  e.currentTarget.style.boxShadow = `0 12px 40px ${plan.glow}`
                  e.currentTarget.style.borderColor = plan.border + '55'
                }
              }}
              onMouseLeave={e => {
                if (!isActive) {
                  e.currentTarget.style.transform = 'translateY(0)'
                  e.currentTarget.style.boxShadow = 'none'
                  e.currentTarget.style.borderColor = '#1c1c22'
                }
              }}
            >
              {/* Badge */}
              {plan.badge && (
                <div style={{
                  position: 'absolute', top: '1.2rem', right: '1.2rem',
                  background: `${plan.color}22`,
                  border: `1px solid ${plan.color}55`,
                  borderRadius: '999px',
                  padding: '0.25rem 0.75rem',
                  color: plan.color, fontSize: '0.7rem', fontWeight: 700,
                  letterSpacing: '0.05em',
                }}>
                  {plan.badge}
                </div>
              )}

              {/* Active badge */}
              {isActive && (
                <div style={{
                  position: 'absolute', top: '1.2rem', left: '1.2rem',
                  background: `${plan.color}22`,
                  border: `1px solid ${plan.color}55`,
                  borderRadius: '999px',
                  padding: '0.25rem 0.75rem',
                  color: plan.color, fontSize: '0.68rem', fontWeight: 700,
                  letterSpacing: '0.06em', textTransform: 'uppercase',
                  display: 'flex', alignItems: 'center', gap: '0.3rem',
                }}>
                  <Check size={10} /> Current Plan
                </div>
              )}

              {/* Plan icon */}
              <div style={{
                width: '52px', height: '52px', borderRadius: '14px',
                background: `${plan.color}18`,
                border: `1px solid ${plan.color}44`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: plan.color, marginTop: isActive ? '1.8rem' : '0',
                marginBottom: '1.25rem',
              }}>
                {plan.icon}
              </div>

              <h2 style={{ fontSize: '1.4rem', fontWeight: 700, color: '#fff', marginBottom: '0.3rem' }}>
                {plan.name}
              </h2>
              <p style={{ color: '#6b7280', fontSize: '0.85rem', marginBottom: '1.5rem' }}>
                {plan.tagline}
              </p>

              {/* Price */}
              <div style={{ marginBottom: '1.75rem' }}>
                <span style={{ fontSize: '2.2rem', fontWeight: 800, color: plan.color }}>
                  {plan.price}
                </span>
                <span style={{ color: '#4b5563', fontSize: '0.85rem', marginLeft: '0.4rem' }}>
                  / {plan.period}
                </span>
              </div>

              {/* Features list for this plan */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginBottom: '2rem' }}>
                {FEATURES.map((feature) => {
                  const included = feature[plan.key]
                  return (
                    <div key={feature.key} style={{
                      display: 'flex', alignItems: 'center', gap: '0.7rem',
                      opacity: included ? 1 : 0.4,
                    }}>
                      <div style={{
                        width: '20px', height: '20px', borderRadius: '6px',
                        background: included ? `${plan.color}22` : '#1c1c22',
                        border: `1px solid ${included ? plan.color + '55' : '#2a2a32'}`,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        color: included ? plan.color : '#4b5563', flexShrink: 0,
                      }}>
                        {included ? <Check size={11} /> : <X size={11} />}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: included ? '#d1d5db' : '#4b5563', fontSize: '0.875rem' }}>
                        <span style={{ color: included ? plan.color + 'cc' : '#374151' }}>{feature.icon}</span>
                        {feature.label}
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* CTA Button */}
              <button
                onClick={() => handleActivate(plan.key)}
                disabled={isActive || isActivating}
                style={{
                  width: '100%',
                  padding: '0.85rem',
                  borderRadius: '0.75rem',
                  background: isActive
                    ? `${plan.color}22`
                    : `linear-gradient(135deg, ${plan.color}, ${plan.color}cc)`,
                  color: isActive ? plan.color : '#fff',
                  fontWeight: 700,
                  fontSize: '0.95rem',
                  border: isActive ? `1px solid ${plan.color}44` : 'none',
                  cursor: isActive ? 'default' : 'pointer',
                  opacity: isActivating ? 0.7 : 1,
                  transition: 'transform 0.15s, opacity 0.15s, box-shadow 0.15s',
                  boxShadow: isActive ? 'none' : `0 4px 18px ${plan.glow}`,
                }}
                onMouseEnter={e => { if (!isActive) e.currentTarget.style.transform = 'translateY(-1px)' }}
                onMouseLeave={e => { if (!isActive) e.currentTarget.style.transform = 'translateY(0)' }}
              >
                {isActivating
                  ? 'Activating…'
                  : isActive
                    ? '✓ Active Plan'
                    : `Activate ${plan.name}`}
              </button>
            </div>
          )
        })}
      </div>

      {/* Feature comparison table */}
      <div style={{ maxWidth: '1100px', margin: '0 auto' }}>
        <h2 style={{
          fontSize: '1.4rem', fontWeight: 700, color: '#fff',
          marginBottom: '1.5rem', textAlign: 'center',
        }}>
          Full Feature Comparison
        </h2>

        <div style={{
          background: '#111115',
          border: '1px solid #1c1c22',
          borderRadius: '1.25rem',
          overflow: 'hidden',
        }}>
          {/* Table header */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: '1fr repeat(3, 120px)',
            background: '#0f0f12',
            borderBottom: '1px solid #1c1c22',
            padding: '1rem 1.5rem',
          }}>
            <div style={{ color: '#6b7280', fontSize: '0.8rem', fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase' }}>Feature</div>
            {PLANS.map(p => (
              <div key={p.key} style={{ textAlign: 'center', color: p.color, fontSize: '0.875rem', fontWeight: 700 }}>
                {p.name}
              </div>
            ))}
          </div>

          {/* Table rows */}
          {FEATURES.map((feature, i) => (
            <div
              key={feature.key}
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr repeat(3, 120px)',
                padding: '0.9rem 1.5rem',
                borderBottom: i < FEATURES.length - 1 ? '1px solid #18181e' : 'none',
                background: i % 2 === 0 ? 'transparent' : '#0e0e12',
                alignItems: 'center',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: '#d1d5db', fontSize: '0.875rem' }}>
                <span style={{ color: '#4b5563' }}>{feature.icon}</span>
                {feature.label}
              </div>
              {PLANS.map(p => (
                <div key={p.key} style={{ textAlign: 'center' }}>
                  {feature[p.key]
                    ? <Check size={16} style={{ color: p.color, margin: '0 auto' }} />
                    : <X size={16} style={{ color: '#2a2a32', margin: '0 auto' }} />}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');
      `}</style>
    </div>
  )
}

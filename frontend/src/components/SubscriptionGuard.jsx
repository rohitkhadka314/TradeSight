import React from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Crown, Lock, Zap, Star } from 'lucide-react'
import { useSubscription } from '../SubscriptionContext'

const TIER_META = {
  pro: {
    label: 'Pro',
    color: '#7c3aed',
    glow: 'rgba(124,58,237,0.25)',
    icon: <Zap size={22} />,
    description: 'Unlock Quantile Forecasting & Portfolio Analytics',
  },
  premium: {
    label: 'Premium',
    color: '#f59e0b',
    glow: 'rgba(245,158,11,0.25)',
    icon: <Crown size={22} />,
    description: 'Unlock all features including Backtesting & Model Evaluation',
  },
}

/**
 * Wraps a route and blocks access if the user's tier is insufficient.
 * Shows a premium upgrade card instead.
 *
 * Props:
 *   requiredTier – "pro" | "premium"
 *   featureKey   – key from FEATURE_TIERS (used for canAccess check)
 *   featureName  – human-readable feature name shown on the lock screen
 *   children     – the protected page component
 */
export default function SubscriptionGuard({ requiredTier, featureKey, featureName, children }) {
  const { user, loading, canAccess } = useSubscription()
  const navigate = useNavigate()

  if (loading) {
    return (
      <div style={{
        minHeight: '100vh', background: '#0b0b0d', display: 'flex',
        alignItems: 'center', justifyContent: 'center',
      }}>
        <div className="spin-loader" />
      </div>
    )
  }

  if (!user) return <Navigate to="/auth" />

  if (canAccess(featureKey)) return children

  const meta = TIER_META[requiredTier] ?? TIER_META.pro

  return (
    <div style={{
      minHeight: '100vh',
      background: '#0b0b0d',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '2rem',
    }}>
      <div style={{
        background: '#111115',
        border: `1px solid ${meta.color}55`,
        borderRadius: '1.5rem',
        padding: '3rem 2.5rem',
        maxWidth: '480px',
        width: '100%',
        textAlign: 'center',
        boxShadow: `0 0 60px ${meta.glow}`,
        animation: 'fadeSlideUp 0.4s ease',
      }}>
        {/* Icon */}
        <div style={{
          width: '72px', height: '72px',
          borderRadius: '50%',
          background: `${meta.color}22`,
          border: `2px solid ${meta.color}66`,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          margin: '0 auto 1.5rem',
          color: meta.color,
        }}>
          {meta.icon}
        </div>

        {/* Lock badge */}
        <div style={{
          display: 'inline-flex', alignItems: 'center', gap: '0.4rem',
          background: `${meta.color}18`,
          border: `1px solid ${meta.color}44`,
          borderRadius: '999px',
          padding: '0.3rem 0.9rem',
          color: meta.color,
          fontSize: '0.75rem',
          fontWeight: 600,
          marginBottom: '1rem',
          letterSpacing: '0.05em',
          textTransform: 'uppercase',
        }}>
          <Lock size={12} />
          {meta.label} Feature
        </div>

        <h2 style={{ color: '#fff', fontSize: '1.6rem', fontWeight: 700, marginBottom: '0.75rem' }}>
          {featureName}
        </h2>
        <p style={{ color: '#9ca3af', fontSize: '0.95rem', lineHeight: 1.6, marginBottom: '2rem' }}>
          {meta.description}. Upgrade your plan to unlock this and other powerful tools.
        </p>

        {/* Current tier pill */}
        <div style={{
          display: 'inline-block',
          background: '#1c1c22',
          border: '1px solid #2a2a32',
          borderRadius: '999px',
          padding: '0.4rem 1rem',
          color: '#6b7280',
          fontSize: '0.8rem',
          marginBottom: '1.5rem',
        }}>
          Current plan: <strong style={{ color: '#d1d5db', textTransform: 'capitalize' }}>
            {user?.subscription_tier ?? 'normal'}
          </strong>
        </div>

        {/* CTA */}
        <button
          onClick={() => navigate('/pricing')}
          style={{
            display: 'block',
            width: '100%',
            padding: '0.9rem',
            borderRadius: '0.75rem',
            background: `linear-gradient(135deg, ${meta.color}, ${meta.color}cc)`,
            color: '#fff',
            fontWeight: 700,
            fontSize: '1rem',
            border: 'none',
            cursor: 'pointer',
            transition: 'transform 0.15s, box-shadow 0.15s',
            boxShadow: `0 4px 20px ${meta.glow}`,
          }}
          onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = `0 8px 30px ${meta.glow}` }}
          onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = `0 4px 20px ${meta.glow}` }}
        >
          Upgrade to {meta.label}
        </button>

        <button
          onClick={() => navigate(-1)}
          style={{
            marginTop: '1rem',
            background: 'none',
            border: 'none',
            color: '#6b7280',
            fontSize: '0.85rem',
            cursor: 'pointer',
            textDecoration: 'underline',
          }}
        >
          Go back
        </button>
      </div>

      <style>{`
        @keyframes fadeSlideUp {
          from { opacity: 0; transform: translateY(24px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .spin-loader {
          width: 40px; height: 40px;
          border: 3px solid #1c1c22;
          border-top-color: #1cd4a8;
          border-radius: 50%;
          animation: spin 0.7s linear infinite;
        }
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>
    </div>
  )
}

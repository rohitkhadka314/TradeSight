import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'

// Feature → minimum tier required
const FEATURE_TIERS = {
  forecast:  'normal',
  risk:      'normal',
  articles:  'normal',
  trending:  'normal',
  quantile:  'pro',
  portfolio: 'pro',
  backtest:  'premium',
  evaluation:'premium',
}

const TIER_RANK = { normal: 0, pro: 1, premium: 2 }

const SubscriptionContext = createContext(null)

export function SubscriptionProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  const refreshUser = useCallback(async () => {
    const token = localStorage.getItem('token')
    if (!token) { 
      console.log('DEBUG: No token found in localStorage')
      setUser(null)
      setLoading(false)
      return 
    }
    try {
      const res = await fetch(`${API_BASE}/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        const data = await res.json()
        console.log('DEBUG: User data from /auth/me:', data)
        setUser(data)
      } else {
        console.log('DEBUG: /auth/me failed with status:', res.status)
        setUser(null)
      }
    } catch (err) {
      console.log('DEBUG: /auth/me error:', err)
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { refreshUser() }, [refreshUser])

  /**
   * Returns true if the current user's tier meets or exceeds
   * the minimum tier required for the given feature key.
   */
  const canAccess = (featureKey) => {
    if (!user) return false
    const required = FEATURE_TIERS[featureKey] ?? 'normal'
    const userRank = TIER_RANK[user.subscription_tier] ?? 0
    return userRank >= TIER_RANK[required]
  }

  /**
   * Upgrade / downgrade tier via backend.
   * Returns { success, error }.
   */
  const updateTier = async (tier) => {
    const token = localStorage.getItem('token')
    if (!token) return { success: false, error: 'Not authenticated' }
    try {
      const res = await fetch(`${API_BASE}/auth/subscription`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ tier }),
      })
      const data = await res.json()
      if (!res.ok) return { success: false, error: data.detail || 'Update failed' }
      setUser(data)
      return { success: true }
    } catch (err) {
      return { success: false, error: err.message }
    }
  }

  return (
    <SubscriptionContext.Provider
      value={{ user, loading, refreshUser, canAccess, updateTier, FEATURE_TIERS, TIER_RANK }}
    >
      {children}
    </SubscriptionContext.Provider>
  )
}

export function useSubscription() {
  const ctx = useContext(SubscriptionContext)
  if (!ctx) throw new Error('useSubscription must be used within SubscriptionProvider')
  return ctx
}

export { FEATURE_TIERS, TIER_RANK }

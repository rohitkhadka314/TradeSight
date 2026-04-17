import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react'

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
        setUser(data)
      } else {
        setUser(null)
      }
    } catch (err) {
      console.error('Failed to refresh user:', err)
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  // Initial load on mount
  useEffect(() => { 
    refreshUser() 
  }, [refreshUser])

  // Listen for token changes:
  // 1. 'storage' event fires when OTHER tabs write to localStorage
  // 2. Custom 'auth-token-changed' event dispatched by Auth.jsx in THIS tab
  useEffect(() => {
    const handleTokenChange = () => refreshUser()
    window.addEventListener('storage', handleTokenChange)
    window.addEventListener('auth-token-changed', handleTokenChange)
    return () => {
      window.removeEventListener('storage', handleTokenChange)
      window.removeEventListener('auth-token-changed', handleTokenChange)
    }
  }, [refreshUser])

  /**
   * Memoized canAccess function - recalculates only when user changes
   * Returns a function that can check feature access without recalculating tier logic
   */
  const canAccess = useCallback((featureKey) => {
    if (!user) return false
    const required = FEATURE_TIERS[featureKey] ?? 'normal'
    const userRank = TIER_RANK[user.subscription_tier] ?? 0
    return userRank >= TIER_RANK[required]
  }, [user])

  /**
   * Upgrade / downgrade tier via backend.
   * Returns { success, error }.
   */
  const updateTier = useCallback(async (tier) => {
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
  }, [])

  // Memoize context value to prevent unnecessary re-renders of children
  const contextValue = useMemo(() => ({
    user,
    loading,
    refreshUser,
    canAccess,
    updateTier,
    FEATURE_TIERS,
    TIER_RANK,
  }), [user, loading, refreshUser, canAccess, updateTier])

  return (
    <SubscriptionContext.Provider value={contextValue}>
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

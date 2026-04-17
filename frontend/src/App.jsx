import { useState, useEffect } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { GoogleOAuthProvider } from '@react-oauth/google'
import { SubscriptionProvider } from './SubscriptionContext'
import SubscriptionGuard from './components/SubscriptionGuard'

import AuthPages from './pages/Auth'
import ForecastPage from './pages/Forecast'
import Landing from './pages/Landing'
import RiskAnalysis from './pages/RiskAnalysis'
import Articles from './pages/Articles'
import Backtesting from './pages/Backtesting'
import Trending from './pages/Trending'
import QuantileForecast from './pages/QuantileForecast'
import Portfolio from './pages/Portfolio'
import Pricing from './pages/Pricing'
import NewsAnalysis from './pages/NewsAnalysis'
import BrokerNetworkAnalysis from './pages/BrokerNetworkAnalysis'

import './App.css'

function App() {
  const [token, setToken] = useState(localStorage.getItem('token') || '')

  const handleAuthenticated = (newToken) => {
    setToken(newToken)
    if (newToken) {
      localStorage.setItem('token', newToken)
    } else {
      localStorage.removeItem('token')
    }
    // Notify SubscriptionContext to refresh user state immediately (same tab)
    window.dispatchEvent(new Event('auth-token-changed'))
  }

  const handleLogout = () => {
    handleAuthenticated('')
  }

  // Helper: redirect to /auth if not logged in
  const withAuth = (element) =>
    token ? element : <Navigate to="/auth" />

  return (
    <GoogleOAuthProvider clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID}>
      <SubscriptionProvider>
        <Router>
          <Routes>
            {/* Public */}
            <Route path="/" element={<Landing />} />
            <Route path="/auth" element={<AuthPages onAuthenticated={handleAuthenticated} />} />

            {/* Normal tier */}
            <Route path="/forecast"  element={withAuth(<ForecastPage token={token} onLogout={handleLogout} />)} />
            <Route path="/risk"      element={withAuth(<RiskAnalysis token={token} />)} />
            <Route path="/articles"  element={withAuth(<Articles />)} />
            <Route path="/trending"  element={withAuth(<Trending token={token} />)} />
            <Route path="/news"      element={withAuth(<NewsAnalysis token={token} />)} />
            <Route path="/broker-network" element={withAuth(<BrokerNetworkAnalysis token={token} onLogout={handleLogout} />)} />

            {/* Pro tier — Quantile Forecast */}
            <Route
              path="/quantile"
              element={withAuth(
                <SubscriptionGuard
                  requiredTier="pro"
                  featureKey="quantile"
                  featureName="Quantile Forecasting"
                >
                  <QuantileForecast token={token} />
                </SubscriptionGuard>
              )}
            />

            {/* Pro tier — Portfolio */}
            <Route
              path="/portfolio"
              element={withAuth(
                <SubscriptionGuard
                  requiredTier="pro"
                  featureKey="portfolio"
                  featureName="Portfolio Analytics"
                >
                  <Portfolio token={token} />
                </SubscriptionGuard>
              )}
            />

            {/* Premium tier — Backtesting */}
            <Route
              path="/backtest"
              element={withAuth(
                <SubscriptionGuard
                  requiredTier="premium"
                  featureKey="backtest"
                  featureName="Strategy Backtesting"
                >
                  <Backtesting token={token} />
                </SubscriptionGuard>
              )}
            />

            {/* Pricing */}
            <Route path="/pricing" element={withAuth(<Pricing />)} />
          </Routes>
        </Router>
      </SubscriptionProvider>
    </GoogleOAuthProvider>
  )
}

export default App

import { useState } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { GoogleOAuthProvider } from '@react-oauth/google'
import AuthPages from './pages/Auth'
import ForecastPage from './pages/Forecast'
import Landing from './pages/Landing'
import RiskAnalysis from './pages/RiskAnalysis'
import Articles from './pages/Articles'
import Backtesting from './pages/Backtesting'
import Trending from './pages/Trending'
import QuantileForecast from './pages/QuantileForecast'
import Portfolio from './pages/Portfolio'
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
  }

  const handleLogout = () => {
    handleAuthenticated('')
  }

  return (
    <GoogleOAuthProvider clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID}>
      <Router>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/auth" element={<AuthPages onAuthenticated={handleAuthenticated} />} />
          <Route
            path="/forecast"
            element={
              token ? (
                <ForecastPage token={token} onLogout={handleLogout} />
              ) : (
                <Navigate to="/auth" />
              )
            }
          />
          <Route
            path="/risk"
            element={
              token ? (
                <RiskAnalysis token={token} />
              ) : (
                <Navigate to="/auth" />
              )
            }
          />
          <Route
            path="/articles"
            element={
              token ? (
                <Articles />
              ) : (
                <Navigate to="/auth" />
              )
            }
          />
          <Route
            path="/backtest"
            element={
              token ? (
                <Backtesting token={token} />
              ) : (
                <Navigate to="/auth" />
              )
            }
          />
          <Route
            path="/trending"
            element={
              token ? (
                <Trending token={token} />
              ) : (
                <Navigate to="/auth" />
              )
            }
          />
          <Route
            path="/quantile"
            element={
              token ? (
                <QuantileForecast token={token} />
              ) : (
                <Navigate to="/auth" />
              )
            }
          />
          <Route
            path="/portfolio"
            element={
              token ? (
                <Portfolio token={token} />
              ) : (
                <Navigate to="/auth" />
              )
            }
          />
        </Routes>
      </Router>
    </GoogleOAuthProvider>
  )
}

export default App

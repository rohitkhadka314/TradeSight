import { useState } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { GoogleOAuthProvider } from '@react-oauth/google'
import AuthPages from './pages/Auth'
import ForecastPage from './pages/Forecast'
import Landing from './pages/Landing'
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
        </Routes>
      </Router>
    </GoogleOAuthProvider>
  )
}

export default App

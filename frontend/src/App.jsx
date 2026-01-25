import { useState } from 'react'
import { GoogleOAuthProvider } from '@react-oauth/google'
import AuthPages from './pages/Auth'
import ForecastPage from './pages/Forecast'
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
      <div>
        {token ? (
          <ForecastPage token={token} onLogout={handleLogout} />
        ) : (
          <AuthPages onAuthenticated={handleAuthenticated} />
        )}
      </div>
    </GoogleOAuthProvider>
  )
}

export default App

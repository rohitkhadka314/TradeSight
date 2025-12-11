import { useState } from 'react'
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
    <div>
      {token ? (
        <ForecastPage token={token} onLogout={handleLogout} />
      ) : (
        <AuthPages onAuthenticated={handleAuthenticated} />
      )}
    </div>
  )
}

export default App

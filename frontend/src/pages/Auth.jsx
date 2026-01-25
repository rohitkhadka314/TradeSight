import React, { useEffect, useState } from 'react'
import { LineChart } from 'lucide-react'
import { GoogleLogin } from '@react-oauth/google'

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'

export default function AuthPages({ onAuthenticated }) {
  const [isSignup, setIsSignup] = useState(false)
  const [email, setEmail] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [token, setToken] = useState(localStorage.getItem('token') || '')
  const [me, setMe] = useState(null)

  useEffect(() => {
    // Sync token with parent if provided
    if (token && onAuthenticated) {
      onAuthenticated(token)
    }
  }, [token, onAuthenticated])

  const title = isSignup ? 'Hello New User!' : 'Welcome Back'
  const buttonText = isSignup ? 'SignUp' : 'Login'
  const toggleText = isSignup ? 'Login' : 'Create an account'
  const googleButtonText = isSignup ? 'Sign up with Google' : 'Sign in with Google'

  const resetMessages = () => {
    setError('')
    setMessage('')
  }

  const handleSignup = async () => {
    if (password !== confirmPassword) {
      setError('Passwords do not match')
      return
    }
    setLoading(true)
    resetMessages()
    try {
      const res = await fetch(`${API_BASE}/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email, password }),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.detail || 'Signup failed')
      }
      setMessage(`Signup successful. Welcome, ${data.username}!`)
      setIsSignup(false)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleLogin = async () => {
    setLoading(true)
    resetMessages()
    try {
      const body = new URLSearchParams({ username: email, password })
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.detail || 'Login failed')
      }
      setToken(data.access_token)
      localStorage.setItem('token', data.access_token)
      setMessage('Login successful')
      if (onAuthenticated) onAuthenticated(data.access_token)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleMe = async () => {
    if (!token) {
      setError('No token found. Please log in.')
      return
    }
    setLoading(true)
    resetMessages()
    try {
      const res = await fetch(`${API_BASE}/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.detail || 'Failed to fetch profile')
      }
      setMe(data)
      setMessage('Profile loaded')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (isSignup) {
      await handleSignup()
    } else {
      await handleLogin()
    }
  }

  const handleToggle = () => {
    setIsSignup((prev) => !prev)
    resetMessages()
  }

  const handleGoogleSuccess = async (credentialResponse) => {
    setLoading(true)
    resetMessages()
    try {
      const res = await fetch(`${API_BASE}/auth/google`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: credentialResponse.credential }),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.detail || 'Google authentication failed')
      }
      setToken(data.access_token)
      localStorage.setItem('token', data.access_token)
      setMessage('Login successful with Google')
      if (onAuthenticated) onAuthenticated(data.access_token)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleGoogleError = () => {
    setError('Google login failed. Please try again.')
  }

  return (
    <div className="min-h-screen w-full bg-[#0b0b0d] flex items-center justify-center px-4">
      <div className="w-full max-w-xl bg-[#111115] border border-[#1c1c20] rounded-2xl px-10 py-12 shadow-2xl shadow-black/40 flex flex-col items-center">
        <div className="mb-8 flex flex-col items-center">
          <div className="h-16 w-16 rounded-full bg-[#1cd4a8] flex items-center justify-center shadow-lg shadow-[#1cd4a8]/30">
            <LineChart className="h-8 w-8 text-[#0b0b0d]" strokeWidth={2.4} />
          </div>
        </div>

        <h1 className="text-white text-3xl font-semibold mb-8 text-center">{title}</h1>

        <form onSubmit={handleSubmit} className="w-full space-y-6">
          {isSignup && (
            <div className="space-y-2">
              <label className="text-sm text-gray-300">Username</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter your username"
                className="w-full rounded-lg bg-[#0f0f12] border border-[#1f1f24] text-white placeholder-gray-500 px-4 py-3 focus:border-[#1cd4a8] focus:outline-none transition"
                required
              />
            </div>
          )}

          <div className="space-y-2">
            <label className="text-sm text-gray-300">Email Address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              className="w-full rounded-lg bg-[#0f0f12] border border-[#1f1f24] text-white placeholder-gray-500 px-4 py-3 focus:border-[#1cd4a8] focus:outline-none transition"
              required
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm text-gray-300">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full rounded-lg bg-[#0f0f12] border border-[#1f1f24] text-white placeholder-gray-500 px-4 py-3 focus:border-[#1cd4a8] focus:outline-none transition"
              required
            />
          </div>

          {isSignup && (
            <div className="space-y-2">
              <label className="text-sm text-gray-300">Confirm Password</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm your password"
                className="w-full rounded-lg bg-[#0f0f12] border border-[#1f1f24] text-white placeholder-gray-500 px-4 py-3 focus:border-[#1cd4a8] focus:outline-none transition"
                required
              />
            </div>
          )}

          {error && <div className="text-sm text-red-400">{error}</div>}
          {message && <div className="text-sm text-emerald-400">{message}</div>}

          <button
            type="submit"
            disabled={loading}
            className="mt-4 w-full bg-[#21cfa4] hover:bg-[#1bc39a] disabled:opacity-60 text-white font-semibold py-3 rounded-lg transition"
          >
            {loading ? 'Please wait...' : buttonText}
          </button>
        </form>

        <div className="mt-8 w-full">
          <div className="flex flex-col items-center space-y-4">
            <div className="relative w-full">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-[#1f1f24]"></div>
              </div>
            </div>
            <GoogleLogin
              onSuccess={handleGoogleSuccess}
              onError={handleGoogleError}
              theme="dark"
              size="large"
            />
          </div>
        </div>

        <button
          className="mt-6 text-[#21cfa4] text-sm font-medium"
          onClick={handleToggle}
          type="button"
        >
          {toggleText}
        </button>

        {/* <div className="mt-6 w-full space-y-2">
          <button
            type="button"
            onClick={handleMe}
            className="w-full border border-[#1f1f24] text-white py-2 rounded-lg hover:border-[#21cfa4] transition"
          >
            Fetch Profile (/auth/me)
          </button>
          {me && (
            <div className="text-sm text-gray-300 bg-[#0f0f12] border border-[#1f1f24] rounded-lg p-3">
              <div>ID: {me.id}</div>
              <div>Username: {me.username}</div>
              <div>Email: {me.email}</div>
            </div>
          )}
        </div> */}
      </div>
    </div>
  )
}
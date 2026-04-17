import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LineChart, Mail, Lock, User, ArrowLeft, CheckCircle } from 'lucide-react'
import { GoogleLogin } from '@react-oauth/google'

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'

export default function AuthPages({ onAuthenticated }) {
  const navigate = useNavigate()
  const [isSignup, setIsSignup] = useState(false)
  const [isForgotPassword, setIsForgotPassword] = useState(false)
  const [resetStep, setResetStep] = useState(1) // 1: email, 2: code, 3: new password
  const [email, setEmail] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [resetEmail, setResetEmail] = useState('')
  const [resetCode, setResetCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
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
      localStorage.setItem('token', data.access_token)
      // Notify SubscriptionContext in the same tab to refresh user immediately
      window.dispatchEvent(new Event('auth-token-changed'))
      setToken(data.access_token)
      setMessage('Login successful')
      if (onAuthenticated) onAuthenticated(data.access_token)
      navigate('/forecast')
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
      localStorage.setItem('token', data.access_token)
      // Notify SubscriptionContext in the same tab to refresh user immediately
      window.dispatchEvent(new Event('auth-token-changed'))
      setToken(data.access_token)
      setMessage('Login successful with Google')
      if (onAuthenticated) onAuthenticated(data.access_token)
      navigate('/forecast')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleGoogleError = () => {
    setError('Google login failed. Please try again.')
  }

  const handleForgotPasswordRequest = async () => {
    if (!resetEmail) {
      setError('Please enter your email address')
      return
    }
    setLoading(true)
    resetMessages()
    try {
      const res = await fetch(`${API_BASE}/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: resetEmail }),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.detail || 'Failed to send reset email')
      }
      setMessage('Reset code sent to your email')
      setResetStep(2)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleVerifyResetCode = async () => {
    if (!resetCode) {
      setError('Please enter the reset code')
      return
    }
    setLoading(true)
    resetMessages()
    try {
      const res = await fetch(`${API_BASE}/auth/verify-reset-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: resetEmail, code: resetCode }),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.detail || 'Invalid or expired reset code')
      }
      setMessage('Code verified successfully')
      setResetStep(3)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleResetPassword = async () => {
    if (newPassword !== confirmNewPassword) {
      setError('Passwords do not match')
      return
    }
    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters')
      return
    }
    setLoading(true)
    resetMessages()
    try {
      const res = await fetch(`${API_BASE}/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          email: resetEmail, 
          code: resetCode,
          new_password: newPassword 
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.detail || 'Failed to reset password')
      }
      setMessage('Password reset successfully! Please log in.')
      setTimeout(() => {
        handleBackToLogin()
      }, 2000)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleBackToLogin = () => {
    setIsForgotPassword(false)
    setResetStep(1)
    setResetEmail('')
    setResetCode('')
    setNewPassword('')
    setConfirmNewPassword('')
    resetMessages()
  }

  return (
    <div className="min-h-screen w-full bg-[#0b0b0d] flex items-center justify-center px-4">
      <div className="w-full max-w-xl bg-[#111115] border border-[#1c1c20] rounded-2xl px-10 py-12 shadow-2xl shadow-black/40 flex flex-col items-center">
        <div className="mb-8 flex flex-col items-center">
          <div className="h-16 w-16 rounded-full bg-[#1cd4a8] flex items-center justify-center shadow-lg shadow-[#1cd4a8]/30">
            <LineChart className="h-8 w-8 text-[#0b0b0d]" strokeWidth={2.4} />
          </div>
        </div>

        {!isForgotPassword ? (
          <>
            <h1 className="text-white text-3xl font-semibold mb-8 text-center">
              {isSignup ? 'Hello New User!' : 'Welcome Back'}
            </h1>

            <form onSubmit={handleSubmit} className="w-full space-y-6">
              {!isSignup && (
                <div className="space-y-2">
                  <label className="text-sm text-gray-300">Username or Email</label>
                  <input
                    type="text"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter your username or email"
                    className="w-full rounded-lg bg-[#0f0f12] border border-[#1f1f24] text-white placeholder-gray-500 px-4 py-3 focus:border-[#1cd4a8] focus:outline-none transition"
                    required
                  />
                </div>
              )}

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

              {isSignup && (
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
              )}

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
                {loading ? 'Please wait...' : (isSignup ? 'SignUp' : 'Login')}
              </button>
            </form>

            {!isSignup && (
              <button
                type="button"
                onClick={() => setIsForgotPassword(true)}
                className="mt-4 text-[#1cd4a8] text-sm font-medium hover:text-[#21cfa4] transition"
              >
                Forgot Password?
              </button>
            )}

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
              onClick={() => setIsSignup(!isSignup)}
              type="button"
            >
              {isSignup ? 'Login' : 'Create an account'}
            </button>
          </>
        ) : (
          <>
            {/* FORGOT PASSWORD VIEW */}
            <div className="flex items-center mb-8">
              <button
                type="button"
                onClick={handleBackToLogin}
                className="mr-3 text-[#1cd4a8] hover:text-[#21cfa4] transition"
              >
                <ArrowLeft className="h-6 w-6" />
              </button>
              <h1 className="text-white text-2xl font-semibold">Reset Password</h1>
            </div>

            {resetStep === 1 && (
              <div className="w-full space-y-6">
                <div className="flex justify-center mb-6">
                  <Mail className="h-12 w-12 text-[#1cd4a8]" />
                </div>
                <p className="text-gray-300 text-center text-sm">
                  Enter your email address and we'll send you a reset code
                </p>
                <div className="space-y-2">
                  <label className="text-sm text-gray-300">Email Address</label>
                  <input
                    type="email"
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder="your@email.com"
                    className="w-full rounded-lg bg-[#0f0f12] border border-[#1f1f24] text-white placeholder-gray-500 px-4 py-3 focus:border-[#1cd4a8] focus:outline-none transition"
                    required
                  />
                </div>
                {error && <div className="text-sm text-red-400">{error}</div>}
                {message && <div className="text-sm text-emerald-400">{message}</div>}
                <button
                  type="button"
                  onClick={handleForgotPasswordRequest}
                  disabled={loading}
                  className="w-full bg-[#21cfa4] hover:bg-[#1bc39a] disabled:opacity-60 text-white font-semibold py-3 rounded-lg transition"
                >
                  {loading ? 'Sending...' : 'Send Reset Code'}
                </button>
              </div>
            )}

            {resetStep === 2 && (
              <div className="w-full space-y-6">
                <div className="flex justify-center mb-6">
                  <CheckCircle className="h-12 w-12 text-[#1cd4a8]" />
                </div>
                <p className="text-gray-300 text-center text-sm">
                  Enter the reset code sent to your email
                </p>
                <div className="space-y-2">
                  <label className="text-sm text-gray-300">Reset Code</label>
                  <input
                    type="text"
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value)}
                    placeholder="Enter 6-digit code"
                    className="w-full rounded-lg bg-[#0f0f12] border border-[#1f1f24] text-white placeholder-gray-500 px-4 py-3 text-center tracking-widest focus:border-[#1cd4a8] focus:outline-none transition"
                    maxLength="6"
                    required
                  />
                </div>
                {error && <div className="text-sm text-red-400">{error}</div>}
                {message && <div className="text-sm text-emerald-400">{message}</div>}
                <button
                  type="button"
                  onClick={handleVerifyResetCode}
                  disabled={loading}
                  className="w-full bg-[#21cfa4] hover:bg-[#1bc39a] disabled:opacity-60 text-white font-semibold py-3 rounded-lg transition"
                >
                  {loading ? 'Verifying...' : 'Verify Code'}
                </button>
              </div>
            )}

            {resetStep === 3 && (
              <div className="w-full space-y-6">
                <div className="flex justify-center mb-6">
                  <Lock className="h-12 w-12 text-[#1cd4a8]" />
                </div>
                <p className="text-gray-300 text-center text-sm">
                  Create your new password
                </p>
                <div className="space-y-2">
                  <label className="text-sm text-gray-300">New Password</label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new password"
                    className="w-full rounded-lg bg-[#0f0f12] border border-[#1f1f24] text-white placeholder-gray-500 px-4 py-3 focus:border-[#1cd4a8] focus:outline-none transition"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm text-gray-300">Confirm Password</label>
                  <input
                    type="password"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Confirm new password"
                    className="w-full rounded-lg bg-[#0f0f12] border border-[#1f1f24] text-white placeholder-gray-500 px-4 py-3 focus:border-[#1cd4a8] focus:outline-none transition"
                    required
                  />
                </div>
                {error && <div className="text-sm text-red-400">{error}</div>}
                {message && <div className="text-sm text-emerald-400">{message}</div>}
                <button
                  type="button"
                  onClick={handleResetPassword}
                  disabled={loading}
                  className="w-full bg-[#21cfa4] hover:bg-[#1bc39a] disabled:opacity-60 text-white font-semibold py-3 rounded-lg transition"
                >
                  {loading ? 'Resetting...' : 'Reset Password'}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
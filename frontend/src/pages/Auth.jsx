import React from "react";
import { Mail, Lock, User, EyeOff, Eye } from "lucide-react";

export default function AuthPages() {
  const [isSignup, setIsSignup] = React.useState(false);
  const [showPassword, setShowPassword] = React.useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = React.useState(false);

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-[#0f0f0f] via-[#1a1a2e] to-[#0f0f0f] flex overflow-hidden">
      {/* Left Side - Marketing Section */}
      <div className="hidden lg:flex w-1/2 flex-col justify-between p-12 relative overflow-hidden">
        {/* Background Elements */}
        <div className="absolute top-0 left-0 w-96 h-96 bg-emerald-500/15 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2"></div>
        <div className="absolute bottom-0 right-0 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl translate-x-1/2 translate-y-1/2"></div>
        <div className="absolute top-1/2 left-1/2 w-72 h-72 bg-blue-500/5 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2"></div>

        {/* Animated Chart/Graph Visualization */}
        <div className="absolute inset-0 opacity-5">
          <svg className="w-full h-full" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice">
            <defs>
              <linearGradient id="chartGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#10b981" />
                <stop offset="100%" stopColor="#059669" />
              </linearGradient>
            </defs>
            <polyline points="0,250 50,200 100,220 150,100 200,150 250,80 300,120 350,60 400,90" fill="none" stroke="url(#chartGradient)" strokeWidth="3" />
          </svg>
        </div>

        {/* Header */}
        <div className="relative z-10">
          <div className="flex items-center space-x-3 mb-20">
            <div className="relative">
              <div className="absolute inset-0 bg-gradient-to-r from-emerald-400 to-emerald-600 rounded-full blur-lg opacity-75"></div>
              <div className="relative h-14 w-14 rounded-full bg-gradient-to-br from-[#1a1a1a] to-[#2d2d3d] border border-emerald-500/50 flex items-center justify-center">
                <div className="text-2xl font-bold bg-gradient-to-r from-emerald-400 to-emerald-300 bg-clip-text text-transparent">FS</div>
              </div>
            </div>
            <div>
              <h1 className="text-white text-3xl font-bold">ForeSight</h1>
            </div>
          </div>

          {/* Main Visual Section */}
          <div className="space-y-12">
            {/* Trading Cards Visualization */}
            <div className="relative h-48 mb-12">
              {/* Floating card 1 */}
              <div className="absolute top-0 left-0 w-40 h-32 bg-gradient-to-br from-emerald-500/20 to-transparent border border-emerald-500/40 rounded-2xl p-4 backdrop-blur-sm transform -rotate-6 hover:rotate-0 transition-transform duration-300">
                <div className="text-emerald-400 text-xs font-semibold mb-2">NEPSE</div>
                <div className="text-white text-2xl font-bold mb-2">2631.17</div>
                <div className="text-emerald-400 text-sm font-semibold">↑ 2.5%</div>
              </div>

              {/* Floating card 2 */}
              <div className="absolute top-8 left-48 w-40 h-32 bg-gradient-to-br from-blue-500/20 to-transparent border border-blue-500/40 rounded-2xl p-4 backdrop-blur-sm transform rotate-3 hover:rotate-0 transition-transform duration-300">
                <div className="text-blue-400 text-xs font-semibold mb-2">AAPL</div>
                <div className="text-white text-2xl font-bold mb-2">$189.75</div>
                <div className="text-blue-400 text-sm font-semibold">↓ -5.2%</div>
              </div>

              {/* Floating card 3 */}
              <div className="absolute top-16 right-0 w-40 h-32 bg-gradient-to-br from-purple-500/20 to-transparent border border-purple-500/40 rounded-2xl p-4 backdrop-blur-sm transform -rotate-3 hover:rotate-0 transition-transform duration-300">
                <div className="text-purple-400 text-xs font-semibold mb-2">Bitcoin</div>
                <div className="text-white text-2xl font-bold mb-2">$89,601.00</div>
                <div className="text-purple-400 text-sm font-semibold">↓ -1.89%</div>
              </div>
            </div>

            {/* Main Title */}
            <div className="mt-8">
              <h2 className="text-white text-5xl font-bold leading-tight mb-6">
                Smart Market <span className="bg-gradient-to-r from-emerald-400 to-emerald-300 bg-clip-text text-transparent">Intelligence</span>
              </h2>
            </div>

            {/* Animated pulse indicators */}
            <div className="space-y-4">
              <div className="flex items-center space-x-3">
                <div className="relative w-3 h-3">
                  <div className="absolute inset-0 bg-emerald-400 rounded-full animate-pulse"></div>
                  <div className="absolute inset-0 bg-emerald-400 rounded-full opacity-30 animate-ping"></div>
                </div>
                <span className="text-gray-300 text-sm font-medium">Real-time market monitoring</span>
              </div>
              <div className="flex items-center space-x-3">
                <div className="relative w-3 h-3">
                  <div className="absolute inset-0 bg-emerald-400 rounded-full animate-pulse"></div>
                  <div className="absolute inset-0 bg-emerald-400 rounded-full opacity-30 animate-ping"></div>
                </div>
                <span className="text-gray-300 text-sm font-medium">AI-powered predictions</span>
              </div>
              <div className="flex items-center space-x-3">
                <div className="relative w-3 h-3">
                  <div className="absolute inset-0 bg-emerald-400 rounded-full animate-pulse"></div>
                  <div className="absolute inset-0 bg-emerald-400 rounded-full opacity-30 animate-ping"></div>
                </div>
                <span className="text-gray-300 text-sm font-medium">Technical analysis support</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Visual Elements */}
        <div className="relative z-10 flex space-x-6">
          {/* Mini Chart 1 */}
          <div className="flex-1 bg-[#111111]/40 border border-emerald-500/20 rounded-xl p-4 backdrop-blur-sm">
            <div className="flex items-end justify-between h-16 space-x-1">
              <div className="flex-1 bg-gradient-to-t from-emerald-500 to-emerald-400 rounded opacity-70 h-8"></div>
              <div className="flex-1 bg-gradient-to-t from-emerald-500 to-emerald-400 rounded opacity-70 h-12"></div>
              <div className="flex-1 bg-gradient-to-t from-emerald-500 to-emerald-400 rounded opacity-70 h-10"></div>
              <div className="flex-1 bg-gradient-to-t from-emerald-500 to-emerald-400 rounded opacity-70 h-14"></div>
              <div className="flex-1 bg-gradient-to-t from-emerald-500 to-emerald-400 rounded opacity-70 h-9"></div>
            </div>
            <div className="text-gray-400 text-xs mt-3 font-medium">Last 5 days</div>
          </div>

          {/* Mini Chart 2 */}
          <div className="flex-1 bg-[#111111]/40 border border-blue-500/20 rounded-xl p-4 backdrop-blur-sm">
            <div className="flex items-end justify-between h-16 space-x-1">
              <div className="flex-1 bg-gradient-to-t from-blue-500 to-blue-400 rounded opacity-70 h-10"></div>
              <div className="flex-1 bg-gradient-to-t from-blue-500 to-blue-400 rounded opacity-70 h-8"></div>
              <div className="flex-1 bg-gradient-to-t from-blue-500 to-blue-400 rounded opacity-70 h-14"></div>
              <div className="flex-1 bg-gradient-to-t from-blue-500 to-blue-400 rounded opacity-70 h-11"></div>
              <div className="flex-1 bg-gradient-to-t from-blue-500 to-blue-400 rounded opacity-70 h-12"></div>
            </div>
            <div className="text-gray-400 text-xs mt-3 font-medium">Portfolio</div>
          </div>
        </div>
      </div>

      {/* Right Side - Auth Form */}
      <div className="w-full lg:w-1/2 flex flex-col justify-center items-center p-8 lg:p-12 relative">
        <div className="w-full max-w-md space-y-8">
          {/* Mobile Header */}
          <div className="lg:hidden flex flex-col items-center space-y-4 mb-8">
            <div className="relative">
              <div className="absolute inset-0 bg-gradient-to-r from-emerald-400 to-emerald-600 rounded-full blur-lg opacity-75"></div>
              <div className="relative h-16 w-16 rounded-full bg-gradient-to-br from-[#1a1a1a] to-[#2d2d3d] border border-emerald-500/50 flex items-center justify-center">
                <div className="text-3xl font-bold bg-gradient-to-r from-emerald-400 to-emerald-300 bg-clip-text text-transparent">FS</div>
              </div>
            </div>
            <div className="text-center">
              <h1 className="text-white text-3xl font-bold">ForeSight</h1>
              <p className="text-emerald-400/80 text-sm font-medium">Smart Market Predictions</p>
            </div>
          </div>

          {/* Form Container */}
          <div className="relative">
            <div className="absolute inset-0 bg-gradient-to-r from-emerald-500/20 to-transparent rounded-2xl blur-xl"></div>
            <div className="relative bg-[#111111]/80 backdrop-blur-xl p-10 rounded-2xl border border-emerald-500/20 shadow-2xl">
              
              {!isSignup ? (
                <>
                  {/* Login Form */}
                  <div className="mb-8">
                    <h2 className="text-white text-3xl font-bold">Welcome Back</h2>
                    <p className="text-gray-400 text-base mt-2">Sign in to your account to continue</p>
                  </div>

                  <div className="space-y-6">
                    {/* Email Input */}
                    <div className="space-y-2">
                      <label className="text-gray-300 text-sm font-semibold block">Email Address</label>
                      <div className="relative">
                        <Mail className="absolute left-4 top-4 w-5 h-5 text-emerald-400/60" />
                        <input 
                          type="email"
                          className="w-full pl-12 pr-4 py-3 rounded-lg bg-[#1a1a1a]/60 text-white border border-emerald-500/20 focus:border-emerald-500/60 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 transition placeholder-gray-500 text-base" 
                          placeholder="you@example.com" 
                        />
                      </div>
                    </div>

                    {/* Password Input */}
                    <div className="space-y-2">
                      <label className="text-gray-300 text-sm font-semibold block">Password</label>
                      <div className="relative">
                        <Lock className="absolute left-4 top-4 w-5 h-5 text-emerald-400/60" />
                        <input 
                          type={showPassword ? "text" : "password"}
                          className="w-full pl-12 pr-12 py-3 rounded-lg bg-[#1a1a1a]/60 text-white border border-emerald-500/20 focus:border-emerald-500/60 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 transition placeholder-gray-500 text-base" 
                          placeholder="••••••••" 
                        />
                        <button 
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-4 top-4 text-emerald-400/60 hover:text-emerald-400 transition"
                        >
                          {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                        </button>
                      </div>
                    </div>

                    {/* Remember & Forgot */}
                    <div className="flex justify-between items-center text-sm">
                      <label className="flex items-center space-x-2 cursor-pointer">
                        <input type="checkbox" className="w-5 h-5 rounded bg-[#1a1a1a] border border-emerald-500/30 accent-emerald-400 cursor-pointer" />
                        <span className="text-gray-400 font-medium">Remember me</span>
                      </label>
                      <a href="#" className="text-emerald-400/80 hover:text-emerald-400 transition font-medium">Forgot password?</a>
                    </div>

                    {/* Login Button */}
                    <button className="w-full bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-black font-bold py-3 rounded-lg transition transform hover:scale-105 active:scale-95 shadow-lg shadow-emerald-500/30 mt-8 text-base">
                      Sign In
                    </button>
                  </div>

                  {/* Signup Link */}
                  <div className="mt-8 text-center border-t border-gray-700/50 pt-6">
                    <p className="text-gray-400 text-base">Don't have an account? <button onClick={() => setIsSignup(true)} className="text-emerald-400 font-bold hover:text-emerald-300 transition">Create one</button></p>
                  </div>
                </>
              ) : (
                <>
                  {/* Signup Form */}
                  <div className="mb-8">
                    <h2 className="text-white text-3xl font-bold">Join ForeSight</h2>
                    <p className="text-gray-400 text-base mt-2">Create your account to get started</p>
                  </div>

                  <div className="space-y-6">
                    {/* Full Name Input */}
                    <div className="space-y-2">
                      <label className="text-gray-300 text-sm font-semibold block">Full Name</label>
                      <div className="relative">
                        <User className="absolute left-4 top-4 w-5 h-5 text-emerald-400/60" />
                        <input 
                          type="text"
                          className="w-full pl-12 pr-4 py-3 rounded-lg bg-[#1a1a1a]/60 text-white border border-emerald-500/20 focus:border-emerald-500/60 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 transition placeholder-gray-500 text-base" 
                          placeholder="John Doe" 
                        />
                      </div>
                    </div>

                    {/* Email Input */}
                    <div className="space-y-2">
                      <label className="text-gray-300 text-sm font-semibold block">Email Address</label>
                      <div className="relative">
                        <Mail className="absolute left-4 top-4 w-5 h-5 text-emerald-400/60" />
                        <input 
                          type="email"
                          className="w-full pl-12 pr-4 py-3 rounded-lg bg-[#1a1a1a]/60 text-white border border-emerald-500/20 focus:border-emerald-500/60 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 transition placeholder-gray-500 text-base" 
                          placeholder="you@example.com" 
                        />
                      </div>
                    </div>

                    {/* Password Input */}
                    <div className="space-y-2">
                      <label className="text-gray-300 text-sm font-semibold block">Password</label>
                      <div className="relative">
                        <Lock className="absolute left-4 top-4 w-5 h-5 text-emerald-400/60" />
                        <input 
                          type={showPassword ? "text" : "password"}
                          className="w-full pl-12 pr-12 py-3 rounded-lg bg-[#1a1a1a]/60 text-white border border-emerald-500/20 focus:border-emerald-500/60 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 transition placeholder-gray-500 text-base" 
                          placeholder="••••••••" 
                        />
                        <button 
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-4 top-4 text-emerald-400/60 hover:text-emerald-400 transition"
                        >
                          {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                        </button>
                      </div>
                    </div>

                    {/* Confirm Password Input */}
                    <div className="space-y-2">
                      <label className="text-gray-300 text-sm font-semibold block">Confirm Password</label>
                      <div className="relative">
                        <Lock className="absolute left-4 top-4 w-5 h-5 text-emerald-400/60" />
                        <input 
                          type={showConfirmPassword ? "text" : "password"}
                          className="w-full pl-12 pr-12 py-3 rounded-lg bg-[#1a1a1a]/60 text-white border border-emerald-500/20 focus:border-emerald-500/60 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 transition placeholder-gray-500 text-base" 
                          placeholder="••••••••" 
                        />
                        <button 
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          className="absolute right-4 top-4 text-emerald-400/60 hover:text-emerald-400 transition"
                        >
                          {showConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                        </button>
                      </div>
                    </div>

                    {/* Terms Checkbox */}
                    <label className="flex items-start space-x-3 cursor-pointer">
                      <input type="checkbox" className="w-5 h-5 rounded bg-[#1a1a1a] border border-emerald-500/30 accent-emerald-400 cursor-pointer mt-1" />
                      <span className="text-gray-400 text-sm font-medium">I agree to the <a href="#" className="text-emerald-400 hover:text-emerald-300 font-semibold">Terms of Service</a> and <a href="#" className="text-emerald-400 hover:text-emerald-300 font-semibold">Privacy Policy</a></span>
                    </label>

                    {/* Signup Button */}
                    <button className="w-full bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-black font-bold py-3 rounded-lg transition transform hover:scale-105 active:scale-95 shadow-lg shadow-emerald-500/30 mt-8 text-base">
                      Create Account
                    </button>
                  </div>

                  {/* Login Link */}
                  <div className="mt-8 text-center border-t border-gray-700/50 pt-6">
                    <p className="text-gray-400 text-base">Already have an account? <button onClick={() => setIsSignup(false)} className="text-emerald-400 font-bold hover:text-emerald-300 transition">Sign in</button></p>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="text-center text-gray-500 text-xs">
            <p>© 2024 ForeSight. All rights reserved. | <a href="#" className="text-gray-400 hover:text-gray-300">Privacy</a> | <a href="#" className="text-gray-400 hover:text-gray-300">Terms</a></p>
          </div>
        </div>
      </div>
    </div>
  );
}
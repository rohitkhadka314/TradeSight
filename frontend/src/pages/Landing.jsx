import React from 'react';
import { Link } from 'react-router-dom';
import { LineChart, TrendingUp, BarChart3, Brain, Shield, Zap } from 'lucide-react';

const Landing = () => {
  return (
    <div className="min-h-screen w-full bg-[#0b0b0d] flex flex-col">
      {/* Navigation */}
      <nav className="border-b border-[#1c1c20] px-8 py-4 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="h-10 w-10 rounded-full bg-gradient-to-br from-[#1cd4a8] to-[#17a589] flex items-center justify-center shadow-lg shadow-[#1cd4a8]/30">
              <LineChart className="h-5 w-5 text-white" strokeWidth={2.5} />
            </div>
            <span className="text-white text-xl font-bold tracking-tight">TradeSight</span>
          </div>
          <div className="flex items-center space-x-4">
            <Link
              to="/auth"
              className="text-gray-300 hover:text-[#1cd4a8] transition text-sm font-medium"
            >
              Sign In
            </Link>
            <Link
              to="/auth"
              className="bg-[#1cd4a8] hover:bg-[#1bc39a] text-white px-4 py-2 rounded-lg font-semibold transition text-sm"
            >
              Get Started
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="flex-1 flex items-center justify-center px-8 py-20">
        <div className="max-w-6xl mx-auto w-full">
          <div className="text-center mb-16">
            <h1 className="text-5xl md:text-6xl font-bold text-white mb-6 tracking-tight">
              Complete Algo-Tool kit for
              <span className="block bg-gradient-to-r from-[#1cd4a8] to-[#0db8e8] bg-clip-text text-transparent mt-2">
                NEPSE
              </span>
            </h1>
            <p className="text-gray-400 text-lg md:text-xl max-w-2xl mx-auto mb-8">
              Advanced AI-powered forecasting, autonomous news analysis, portfolio optimization, and robust backtesting to master the Nepal Stock Exchange.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link
                to="/auth"
                className="bg-[#1cd4a8] hover:bg-[#1bc39a] text-white px-8 py-3 rounded-lg font-semibold transition shadow-lg shadow-[#1cd4a8]/30 hover:shadow-[#1cd4a8]/50"
              >
                Start Forecasting
              </Link>
              <Link
                to="/forecast"
                className="border border-[#1cd4a8] text-[#1cd4a8] hover:bg-[#1cd4a8]/10 px-8 py-3 rounded-lg font-semibold transition"
              >
                Explore Live Platform
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Flagship Features Section */}
      <section className="px-8 py-20 bg-[#111115]/50 border-y border-[#1c1c20]">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl font-bold text-white text-center mb-16">TradeSight Flagship Features</h2>
          
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            <div className="bg-[#111115] border border-[#1c1c20] rounded-xl p-8 hover:border-[#1cd4a8]/50 transition group">
              <div className="h-12 w-12 rounded-lg bg-gradient-to-br from-[#1cd4a8] to-[#17a589] flex items-center justify-center mb-4 group-hover:shadow-lg group-hover:shadow-[#1cd4a8]/40 transition">
                <Brain className="h-6 w-6 text-white" />
              </div>
              <h3 className="text-white font-semibold text-lg mb-3">AI & Quantile Forecasting</h3>
              <p className="text-gray-400 text-sm">
                Leverage foundational TimeGPT models combined with price action features to forecast NEPSE trends with unparalleled confidence intervals.
              </p>
            </div>

            <div className="bg-[#111115] border border-[#1c1c20] rounded-xl p-8 hover:border-[#1cd4a8]/50 transition group">
              <div className="h-12 w-12 rounded-lg bg-gradient-to-br from-[#1cd4a8] to-[#17a589] flex items-center justify-center mb-4 group-hover:shadow-lg group-hover:shadow-[#1cd4a8]/40 transition">
                <BarChart3 className="h-6 w-6 text-white" />
              </div>
              <h3 className="text-white font-semibold text-lg mb-3">Autonomous News Analysis</h3>
              <p className="text-gray-400 text-sm">
                A Groq-powered AI agent that continuously scrapes Nepali financial sites, extracting real-time market sentiment and actionable sector outlooks.
              </p>
            </div>

            <div className="bg-[#111115] border border-[#1c1c20] rounded-xl p-8 hover:border-[#1cd4a8]/50 transition group">
              <div className="h-12 w-12 rounded-lg bg-gradient-to-br from-[#1cd4a8] to-[#17a589] flex items-center justify-center mb-4 group-hover:shadow-lg group-hover:shadow-[#1cd4a8]/40 transition">
                <TrendingUp className="h-6 w-6 text-white" />
              </div>
              <h3 className="text-white font-semibold text-lg mb-3">Portfolio Optimization</h3>
              <p className="text-gray-400 text-sm">
                Build the ultimate NEPSE portfolio. Track historical growth, calculate Markowitz Efficient Frontiers, and simulate Monte Carlo projections.
              </p>
            </div>

            <div className="bg-[#111115] border border-[#1c1c20] rounded-xl p-8 hover:border-[#1cd4a8]/50 transition group">
              <div className="h-12 w-12 rounded-lg bg-gradient-to-br from-[#1cd4a8] to-[#17a589] flex items-center justify-center mb-4 group-hover:shadow-lg group-hover:shadow-[#1cd4a8]/40 transition">
                <Shield className="h-6 w-6 text-white" />
              </div>
              <h3 className="text-white font-semibold text-lg mb-3">Advanced Risk Analysis</h3>
              <p className="text-gray-400 text-sm">
                Deep dive into idiosyncratic vs. systematic risks. Calculate Beta, Value at Risk (VaR), and GARCH volatility tailor-made for Nepali trading horizons.
              </p>
            </div>

            <div className="bg-[#111115] border border-[#1c1c20] rounded-xl p-8 hover:border-[#1cd4a8]/50 transition group">
              <div className="h-12 w-12 rounded-lg bg-gradient-to-br from-[#1cd4a8] to-[#17a589] flex items-center justify-center mb-4 group-hover:shadow-lg group-hover:shadow-[#1cd4a8]/40 transition">
                <Zap className="h-6 w-6 text-white" />
              </div>
              <h3 className="text-white font-semibold text-lg mb-3">Algorithmic Backtesting</h3>
              <p className="text-gray-400 text-sm">
                Rigorously test your forecasting strategies against historical NEPSE data before risking real capital to guarantee robust trading logic.
              </p>
            </div>

            <div className="bg-[#111115] border border-[#1c1c20] rounded-xl p-8 hover:border-[#1cd4a8]/50 transition group">
              <div className="h-12 w-12 rounded-lg bg-gradient-to-br from-[#1cd4a8] to-[#17a589] flex items-center justify-center mb-4 group-hover:shadow-lg group-hover:shadow-[#1cd4a8]/40 transition">
                <LineChart className="h-6 w-6 text-white" />
              </div>
              <h3 className="text-white font-semibold text-lg mb-3">Real-Time Market Data</h3>
              <p className="text-gray-400 text-sm">
                Access up-to-the-minute trading volumes, trending stocks, and technical feature extraction on over 300+ NEPSE listed equities.
              </p>
            </div>

            <div className="bg-[#111115] border border-[#1c1c20] rounded-xl p-8 hover:border-[#1cd4a8]/50 transition group">
              <div className="h-12 w-12 rounded-lg bg-gradient-to-br from-[#1cd4a8] to-[#17a589] flex items-center justify-center mb-4 group-hover:shadow-lg group-hover:shadow-[#1cd4a8]/40 transition">
                <TrendingUp className="h-6 w-6 text-white" />
              </div>
              <h3 className="text-white font-semibold text-lg mb-3">Broker Network Topology</h3>
              <p className="text-gray-400 text-sm">
                Analyze the market as a social network. Detect true Market Makers, track Smart Money flow, and flag wash trades visually.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Market Insights */}
      <section className="px-8 py-20">
        <div className="max-w-6xl mx-auto">
          <div className="grid md:grid-cols-2 gap-8 mb-12">
            <div className="bg-[#111115] border border-[#1c1c20] rounded-xl p-8">
              <div className="flex items-center space-x-3 mb-4">
                <BarChart3 className="h-6 w-6 text-[#1cd4a8]" />
                <h3 className="text-white font-semibold text-xl">About NEPSE</h3>
              </div>
              <p className="text-gray-400 text-sm leading-relaxed">
                The Nepal Stock Exchange (NEPSE) is the primary stock exchange in Nepal, established in 1993. It serves as the central marketplace for trading securities including stocks, bonds, and derivatives of publicly listed companies. With over 300+ listed companies, NEPSE plays a crucial role in Nepal's financial market ecosystem.
              </p>
            </div>

            <div className="bg-[#111115] border border-[#1c1c20] rounded-xl p-8">
              <div className="flex items-center space-x-3 mb-4">
                <Zap className="h-6 w-6 text-[#1cd4a8]" />
                <h3 className="text-white font-semibold text-xl">Market Volatility</h3>
              </div>
              <p className="text-gray-400 text-sm leading-relaxed">
                NEPSE is characterized by high volatility due to political instability, economic policies, foreign investment flows, and market sentiment. The index experiences significant fluctuations with beta values indicating higher risk. Understanding and forecasting this volatility is essential for successful investing.
              </p>
            </div>

            <div className="bg-[#111115] border border-[#1c1c20] rounded-xl p-8">
              <div className="flex items-center space-x-3 mb-4">
                <TrendingUp className="h-6 w-6 text-[#1cd4a8]" />
                <h3 className="text-white font-semibold text-xl">Importance of Forecasting</h3>
              </div>
              <p className="text-gray-400 text-sm leading-relaxed">
                Accurate forecasting is crucial for predicting future price movements in the financial market. It enables better investment decisions, effective risk management, and portfolio optimization. Reliable forecasts can significantly increase returns and reduce potential losses through informed trading strategies.
              </p>
            </div>

            <div className="bg-[#111115] border border-[#1c1c20] rounded-xl p-8">
              <div className="flex items-center space-x-3 mb-4">
                <Brain className="h-6 w-6 text-[#1cd4a8]" />
                <h3 className="text-white font-semibold text-xl">How Firms Leverage Forecasting</h3>
              </div>
              <p className="text-gray-400 text-sm leading-relaxed">
                Financial institutions utilize advanced models including ARIMA, LSTM neural networks, and machine learning algorithms. These analyze historical data, technical indicators, and macroeconomic factors to enable algorithmic trading, hedging strategies, and providing data-driven investment advice to clients.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="px-8 py-20 bg-gradient-to-r from-[#1cd4a8]/10 to-[#0db8e8]/10 border-t border-[#1c1c20]">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl font-bold text-white mb-6">Ready to Forecast Like a Pro?</h2>
          <p className="text-gray-400 text-lg mb-8">
            Join thousands of investors using TradeSight to make smarter decisions in the NEPSE market.
          </p>
          <Link
            to="/auth"
            className="inline-block bg-[#1cd4a8] hover:bg-[#1bc39a] text-white px-10 py-4 rounded-lg font-semibold transition shadow-lg shadow-[#1cd4a8]/30 hover:shadow-[#1cd4a8]/50"
          >
            Create Your Account
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#1c1c20] px-8 py-8 bg-[#111115]/50">
        <div className="max-w-6xl mx-auto text-center text-gray-500 text-sm">
          <p>© 2026 TradeSight. Advanced Forecasting for NEPSE Market. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
};

export default Landing;
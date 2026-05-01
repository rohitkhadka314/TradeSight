# ForeSight - AI-Powered Stock Market Prediction Platform

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Python 3.11+](https://img.shields.io/badge/Python-3.11%2B-blue)](https://www.python.org/)
[![React 19+](https://img.shields.io/badge/React-19%2B-61DAFB?logo=react)](https://react.dev/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.104%2B-009688)](https://fastapi.tiangolo.com/)

ForeSight (TradeSight) is a **full-stack AI-powered stock market prediction and analysis platform** that combines cutting-edge machine learning models, real-time news sentiment analysis, and advanced portfolio optimization tools.

## 🎯 Key Features

### 📊 Stock Price Forecasting
- **TimeGPT Integration**: Pre-trained transformer model for accurate time series forecasting
- **ARIMA Fallback**: Automatic fallback when API rate limits are exceeded
- **Technical Indicators**: 30+ TA-Lib indicators (RSI, MACD, Bollinger Bands, ATR, etc.)
- **Candlestick Patterns**: DOJI, HAMMER, SHOOTING STAR, ENGULFING detection
- **Price Action Features**: Support/resistance, trend lines, momentum analysis
- **Custom Data Upload**: Forecast using your own CSV datasets

### 🎓 Advanced Forecasting (Pro+)
- **Quantile Forecasting**: Prediction intervals with confidence levels (80%, 95%, 99%)
- **Baseline Comparison**: Compare TimeGPT vs Naive, Moving Average, and Ridge Regression models
- **Feature Engineering**: Select and customize which technical features to include

### 📈 Portfolio Management (Pro+)
- **Optimization Engine**: Sharpe ratio maximization, min-volatility, target return strategies
- **Risk Assessment**: VaR, CVaR, drawdown analysis
- **Correlation Matrix**: Analyze relationships between assets
- **Performance Tracking**: Real-time portfolio metrics and rebalancing alerts

### 🧪 Strategy Backtesting (Premium)
- **Multiple Strategies**: SMA Crossover, RSI-based, MACD-based, Bollinger Bands
- **Performance Metrics**: Total return, Sharpe ratio, max drawdown, win rate
- **Trade Analysis**: Entry/exit visualization, equity curves, monthly heat maps
- **Custom Strategies**: Build and test your own trading rules

### 📰 AI-Powered News Analysis
- **Sentiment Analysis**: LangChain + Groq/Google AI for NLP
- **News Aggregation**: DDGS integration for real-time stock news
- **Ticker Extraction**: Automatically identify relevant stocks from articles
- **Trending Stocks**: Track mention frequency and sentiment trends

### 🕸️ Broker Network Analysis
- **Interactive Visualization**: @xyflow/react network graphs
- **Trading Relationships**: Map broker-to-broker connections
- **Market Influence**: Identify key market players and clusters
- **Volume Analysis**: Buy/sell patterns and net positions

### 🔐 Authentication & Subscription Management
- **JWT Token-Based Auth**: Secure stateless authentication
- **Google OAuth Integration**: One-click sign-in with Google
- **Password Reset**: 6-digit OTP-based password recovery
- **Tiered Access Control**: Normal → Pro → Premium feature restrictions

## 💾 Tech Stack

### Frontend
| Technology | Version | Purpose |
|-----------|---------|---------|
| **React** | 19.2+ | UI framework with hooks |
| **React Router** | v7 | Client-side routing |
| **Vite** | 5.0+ | Fast build tool & dev server |
| **Tailwind CSS** | 4.1+ | Utility-first CSS framework |
| **Lucide Icons** | 1.263+ | 2500+ SVG icons |
| **@xyflow/react** | Latest | Interactive network graphs |
| **@react-oauth/google** | 0.12+ | Google Sign-In |

### Backend
| Technology | Version | Purpose |
|-----------|---------|---------|
| **Python** | 3.11+ | Core language |
| **FastAPI** | 0.104+ | REST API framework |
| **SQLAlchemy** | 2.0+ | ORM for databases |
| **Pydantic** | 2.0+ | Data validation |
| **Pandas** | 2.0+ | Data manipulation |
| **NumPy** | 1.24+ | Numerical computing |
| **Scikit-learn** | 1.3+ | ML baseline models |
| **XGBoost** | 1.7+ | Gradient boosting |
| **TA-Lib** | 0.4+ | Technical indicators |
| **Nixtla (TimeGPT)** | 0.1+ | Transformer forecasting |
| **LangChain** | 0.2+ | LLM framework |
| **Groq API** | Latest | Fast LLM inference |
| **Google GenAI** | 1.0+ | Sentiment analysis |
| **DDGS** | 9.0+ | News scraping |
| **NetworkX** | 3.0+ | Graph analysis |

### Database
| Type | Development | Production |
|------|-----------|-----------|
| **SQLite** | ✅ Primary | ❌ Fallback only |
| **PostgreSQL** | ❌ Optional | ✅ Primary |
| **Location** | `./tradesight.db` | RDS/Cloud DB |

## 🚀 Quick Start

### Prerequisites
- **Node.js** 18+ and npm 9+
- **Python** 3.11+
- **Git** (for cloning)

### 1️⃣ Clone Repository
```bash
git clone https://github.com/yourusername/ForeSight.git
cd ForeSight
```

### 2️⃣ Backend Setup (5 minutes)

```bash
# Activate Python virtual environment
# Windows PowerShell
.\ForeSight\Scripts\Activate.ps1

# macOS/Linux
source ForeSight/bin/activate

# Install dependencies
pip install -r requirements.txt

# Create .env file
cp .env.example .env

# Update .env with your API keys:
# NIXTLA_API_KEY=your_nixtla_key
# GROQ_API_KEY=your_groq_key
# GOOGLE_AI_STUDIO_KEY=your_google_key
# GOOGLE_CLIENT_ID=your_google_oauth_id
# SECRET_KEY=your_jwt_secret (min 32 chars)

# Start backend server
python -m uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000

# API docs available at: http://localhost:8000/docs
```

### 3️⃣ Frontend Setup (5 minutes)

```bash
cd frontend

# Install npm dependencies
npm install

# Create .env file
cp .env.example .env

# Update .env:
# VITE_API_BASE_URL=http://localhost:8000
# VITE_GOOGLE_CLIENT_ID=your_google_client_id

# Start dev server
npm run dev

# Open browser: http://localhost:5173
```

### 4️⃣ Access Application
- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:8000
- **API Docs**: http://localhost:8000/docs (Swagger UI)
- **Alternative Docs**: http://localhost:8000/redoc (ReDoc)

## 📁 Project Structure

```
ForeSight/
├── backend/                          # Python FastAPI backend
│   ├── main.py                       # Application entry point
│   ├── database.py                   # SQLAlchemy configuration
│   ├── schemas.py                    # Pydantic validation models
│   ├── api/                          # API route handlers
│   │   ├── auth.py                   # Authentication endpoints
│   │   ├── forecast.py               # Forecasting endpoints
│   │   ├── news.py                   # News analysis endpoints
│   │   ├── portfolio.py              # Portfolio management
│   │   └── broker_network_api.py     # Broker network analysis
│   ├── ml_pipeline/                  # ML processing modules
│   │   └── broker_network.py         # Broker network construction
│   ├── models/                       # SQLAlchemy ORM models
│   │   ├── user.py                   # User account model
│   │   └── trending.py               # Trending stocks model
│   ├── utils/                        # Utility functions
│   │   ├── data_cleaner.py           # Data preprocessing
│   │   ├── feature_engineer.py       # Technical indicators
│   │   ├── baseline_models.py        # Baseline ML models
│   │   ├── backtester.py             # Backtesting engine
│   │   ├── portfolio_engine.py       # Portfolio optimization
│   │   └── upload_handler.py         # File upload management
│   ├── data/                         # Sample stock CSV files (100+)
│   ├── cache/                        # Cached analysis results
│   ├── uploads/                      # User-uploaded files
│   └── requirements.txt              # Python dependencies
│
├── frontend/                         # React + Vite frontend
│   ├── src/
│   │   ├── main.jsx                  # React entry point
│   │   ├── App.jsx                   # Root component & routing
│   │   ├── SubscriptionContext.jsx   # Global state management
│   │   ├── pages/                    # Route-level components (13)
│   │   │   ├── Landing.jsx           # Homepage
│   │   │   ├── Auth.jsx              # Login/Signup
│   │   │   ├── Forecast.jsx          # Main forecasting tool
│   │   │   ├── QuantileForecast.jsx  # Advanced forecasting (pro)
│   │   │   ├── Portfolio.jsx         # Portfolio optimization (pro)
│   │   │   ├── Backtesting.jsx       # Strategy backtest (premium)
│   │   │   ├── NewsAnalysis.jsx      # AI news analysis
│   │   │   ├── BrokerNetworkAnalysis.jsx
│   │   │   ├── RiskAnalysis.jsx
│   │   │   ├── Trending.jsx
│   │   │   ├── Articles.jsx
│   │   │   ├── ModelEvaluation.jsx
│   │   │   └── Pricing.jsx           # Subscription tiers
│   │   ├── components/               # Reusable components (5)
│   │   │   ├── DataUpload.jsx        # CSV upload interface
│   │   │   ├── FeatureSelector.jsx   # Feature picker
│   │   │   ├── ModelComparisonSelector.jsx
│   │   │   ├── SubscriptionBadge.jsx # Tier display
│   │   │   └── SubscriptionGuard.jsx # Access control
│   │   └── assets/                   # Static assets
│   ├── package.json                  # Node dependencies
│   ├── vite.config.js                # Vite configuration
│   ├── tailwind.config.js            # Tailwind customization
│   └── index.html                    # HTML entry point
│
├── notebooks/                        # Jupyter notebooks for analysis
│   └── *.ipynb                       # Data exploration & demos
│
├── Daily/                            # Stock market data (100+ files)
│   ├── NABIL.csv
│   ├── GBIME.csv
│   ├── CCBL.csv
│   └── ... (100+ additional stocks)
│
├── Dockerfile                        # Multi-stage Docker build
├── docker-compose.yml                # Container orchestration
├── requirements.txt                  # Python dependencies
├── README.md                         # This file
├── .env.example                      # Environment template
├── BACKEND_DOCUMENTATION.md          # Backend API & code docs
├── FRONTEND_DOCUMENTATION.md         # Frontend component docs
└── DATABASE_DOCUMENTATION.md         # Database schema & queries
```

## 🔑 API Endpoints Overview

### Authentication
```
POST   /auth/signup                 # Create account
POST   /auth/login                  # Login with credentials
POST   /auth/google                 # Google OAuth
POST   /auth/forgot-password        # Request password reset
POST   /auth/reset-password         # Reset with OTP
GET    /auth/me                     # Get current user
PUT    /auth/subscription           # Update subscription tier
```

### Forecasting
```
GET    /forecast/tickers            # List available stocks
POST   /forecast/predict            # Generate forecast
GET    /forecast/baseline-comparison # Compare models
POST   /forecast/backtest           # Run backtest (premium)
POST   /forecast/upload             # Upload custom data
```

### News & Sentiment
```
GET    /news/fetch                  # Fetch and analyze news
POST   /news/analyze-sentiment      # Analyze text sentiment
GET    /news/trending               # Get trending topics
```

### Portfolio Management
```
POST   /portfolio/optimize          # Generate optimal allocation (pro)
GET    /portfolio/metrics           # Portfolio performance (pro)
```

### Broker Network
```
GET    /broker-network/analyze      # Analyze broker relationships
```

📚 **Full API documentation** available at `http://localhost:8000/docs` (Swagger UI)

## 📊 Features by Subscription Tier

| Feature | Normal | Pro | Premium |
|---------|--------|-----|---------|
| Stock Forecasting | ✅ | ✅ | ✅ |
| Technical Indicators | ✅ | ✅ | ✅ |
| News Analysis | ✅ | ✅ | ✅ |
| Trending Stocks | ✅ | ✅ | ✅ |
| Quantile Forecasting | ❌ | ✅ | ✅ |
| Portfolio Optimization | ❌ | ✅ | ✅ |
| Risk Analysis (VaR, CVaR) | ❌ | ✅ | ✅ |
| Strategy Backtesting | ❌ | ❌ | ✅ |
| Broker Network Analysis | ✅ | ✅ | ✅ |
| Custom Strategies | ❌ | ❌ | ✅ |
| API Access | ❌ | ❌ | ✅ |
| Priority Support | ❌ | ✅ | ✅ |

## 🔧 Development

### Available Commands

**Backend** (from project root):
```bash
# Run backend with auto-reload
python -m uvicorn backend.main:app --reload --port 8000

# Run specific module
python -m backend.api.forecast

# Run tests
pytest tests/

# Format code
black backend/
```

**Frontend** (from `frontend/` directory):
```bash
# Development server with HMR
npm run dev

# Production build
npm run build

# Preview production build locally
npm run preview

# Lint code
npm run lint
```

**Database**:
```bash
# Create backup (SQLite)
cp tradesight.db tradesight_backup.db

# Reset database
rm tradesight.db  # New DB created on next startup
```

### Environment Configuration

Create `.env` file in project root:

```bash
# Backend Configuration
DATABASE_URL=                          # Leave empty for SQLite, set for PostgreSQL
SECRET_KEY=your-secret-key-min-32-chars
ALLOWED_ORIGINS=http://localhost:5173,http://localhost:5174

# ML/AI APIs
NIXTLA_API_KEY=your_nixtla_api_key
GROQ_API_KEY=your_groq_api_key
GOOGLE_AI_STUDIO_KEY=your_google_ai_key

# Authentication
GOOGLE_CLIENT_ID=your_google_client_id

# Logging
LOG_LEVEL=INFO

# Frontend Configuration (.env in frontend/ directory)
VITE_API_BASE_URL=http://127.0.0.1:8000
VITE_GOOGLE_CLIENT_ID=your_google_client_id
```

## 🗄️ Database

### Development (SQLite)
- **Automatic Creation**: Tables created on first request
- **Location**: `./tradesight.db`
- **Backup**: Simple file copy

**Tables**:
- `users` - User accounts, authentication, subscription tier
- `trending` - Stock trends, sentiment scores, mention counts
- Additional tables for forecasts, portfolios (if extended)

### Production (PostgreSQL)
- **Configuration**: Set `DATABASE_URL` environment variable
- **Connection Pooling**: 5 persistent + 10 overflow connections
- **Auto-Fallback**: Falls back to SQLite if PostgreSQL unavailable

See [DATABASE_DOCUMENTATION.md](DATABASE_DOCUMENTATION.md) for detailed schema.

## 📚 Documentation

Three comprehensive documentation files are included:

1. **[BACKEND_DOCUMENTATION.md](BACKEND_DOCUMENTATION.md)**
   - Complete API endpoint reference (25+ endpoints)
   - Database layer explanation
   - ML pipeline & algorithms
   - Authentication & security
   - Deployment & configuration

2. **[FRONTEND_DOCUMENTATION.md](FRONTEND_DOCUMENTATION.md)**
   - Component architecture & patterns
   - Page components (13 pages)
   - Reusable components (5 components)
   - API integration patterns
   - Styling & responsive design

3. **[DATABASE_DOCUMENTATION.md](DATABASE_DOCUMENTATION.md)**
   - Complete schema definition
   - SQLAlchemy ORM models
   - Query patterns & optimization
   - Backup & recovery procedures
   - Performance tuning

## 🚢 Deployment

### Docker Deployment

```bash
# Build multi-stage image
docker build -t tradesight-backend .

# Run container
docker run -p 8000:8000 \
  -e DATABASE_URL=postgresql://... \
  -e SECRET_KEY=... \
  -e NIXTLA_API_KEY=... \
  tradesight-backend
```

### Azure Static Web Apps

```bash
# Deploy frontend
az staticwebapp create --resource-group mygroup --name tradesight

# Configure backend API proxy in staticwebapp.config.json
```

### Cloud Deployment Checklist
- [ ] Set `ALLOWED_ORIGINS` to production domain
- [ ] Generate strong `SECRET_KEY` (32+ chars)
- [ ] Configure PostgreSQL database
- [ ] Set up API keys (Nixtla, Groq, Google)
- [ ] Enable HTTPS
- [ ] Configure CORS properly
- [ ] Set up logging & monitoring
- [ ] Regular database backups
- [ ] Rate limiting on API endpoints

## 🐛 Troubleshooting

### Backend Issues

**Port 8000 already in use**:
```bash
# Windows
Get-Process -Id (Get-NetTCPConnection -LocalPort 8000).OwningProcess | Stop-Process
# Or use different port
python -m uvicorn backend.main:app --port 8001
```

**TimeGPT rate limit (429 error)**:
- Automatic fallback to ARIMA kicks in
- Check your `NIXTLA_API_KEY` validity
- Results are cached in `/cache/` directory

**Database connection failed**:
- Verify `DATABASE_URL` format if using PostgreSQL
- Check database server is running
- Automatic fallback to SQLite works
- Check user permissions

### Frontend Issues

**CORS errors**:
- Verify `VITE_API_BASE_URL` in `.env`
- Check `ALLOWED_ORIGINS` in backend `.env`
- Ensure frontend URL matches allowed origin

**Google OAuth not working**:
- Verify `VITE_GOOGLE_CLIENT_ID` in `.env`
- Check OAuth credentials in Google Cloud Console
- Ensure redirect URI is configured

**Module not found**:
```bash
# Clear npm cache and reinstall
rm -rf node_modules package-lock.json
npm install
```

## 📞 Support

- 📖 Check detailed documentation files first
- 🐛 Open issues on GitHub
- 💬 Check existing issues for solutions
- 📧 Contact development team

## 📋 Contributing

1. Fork repository
2. Create feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open Pull Request

## 📄 License

This project is licensed under the MIT License - see LICENSE file for details.

## 🙏 Acknowledgments

- **Nixtla (TimeGPT)** - State-of-the-art forecasting
- **TA-Lib** - Technical analysis library
- **LangChain** - LLM framework
- **FastAPI** - Modern API framework
- **React** - UI library
- **Tailwind CSS** - CSS framework

---

**Last Updated**: May 2026  
**Version**: 1.0.0  
**Status**: Production Ready ✅

For detailed technical documentation, see the three comprehensive documentation files included in the repository.

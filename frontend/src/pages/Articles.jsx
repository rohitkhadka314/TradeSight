import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Book, ArrowLeft, ChevronDown, ChevronUp } from 'lucide-react'

const articles = [
    {
        id: 1,
        title: 'Understanding RSI (Relative Strength Index)',
        author: 'Technical Analysis Team',
        date: '2026-01-15',
        category: 'Momentum Indicators',
        summary: 'Learn how RSI helps identify overbought and oversold conditions in the market.',
        content: `The Relative Strength Index (RSI) is a momentum oscillator that measures the speed and magnitude of price changes. Developed by J. Welles Wilder Jr., RSI oscillates between 0 and 100.

**Key Concepts:**
- **Overbought**: RSI above 70 suggests the asset may be overvalued and due for a pullback
- **Oversold**: RSI below 30 indicates the asset may be undervalued and due for a bounce
- **Divergence**: When price makes a new high/low but RSI doesn't, it signals potential reversal

**How to Use RSI:**
1. Look for RSI crossing above 30 (potential buy signal) or below 70 (potential sell signal)
2. Watch for divergences between price and RSI
3. Use RSI in conjunction with other indicators for confirmation

**Best Practices:**
- Default period is 14, but adjust based on your trading timeframe
- RSI works best in ranging markets; in strong trends, it can stay overbought/oversold for extended periods
- Combine with support/resistance levels for better entry/exit points`
    },
    {
        id: 2,
        title: 'MACD: Moving Average Convergence Divergence',
        author: 'Market Insights',
        date: '2026-01-18',
        category: 'Trend Indicators',
        summary: 'Discover how MACD helps traders identify trend changes and momentum.',
        content: `MACD is a trend-following momentum indicator that shows the relationship between two exponential moving averages (EMAs) of a security's price.

**Components:**
- **MACD Line**: 12-period EMA minus 26-period EMA
- **Signal Line**: 9-period EMA of the MACD line
- **Histogram**: Difference between MACD line and signal line

**Trading Signals:**
1. **Crossovers**: When MACD crosses above signal line (bullish) or below (bearish)
2. **Divergence**: Price makes new high/low but MACD doesn't confirm
3. **Zero Line Crossover**: MACD crossing above/below zero indicates trend change

**Advanced Strategies:**
- **Histogram Analysis**: Increasing histogram bars show strengthening momentum
- **Multiple Timeframes**: Use MACD on different timeframes for confluence
- **Overbought/Oversold**: While not its primary use, extreme MACD values can signal reversals

**Common Mistakes to Avoid:**
- Don't rely solely on MACD; use it with price action and support/resistance
- Be cautious of false signals in choppy, sideways markets
- Wait for confirmation before entering trades`
    },
    {
        id: 3,
        title: 'Bollinger Bands: Volatility and Price Levels',
        author: 'Trading Academy',
        date: '2026-01-20',
        category: 'Volatility Indicators',
        summary: 'Master the use of Bollinger Bands for volatility analysis and price levels.',
        content: `Bollinger Bands consist of a middle band (SMA) and two outer bands that are standard deviations away from the middle band. They adapt to volatility, widening during volatile periods and contracting during calm periods.

**Structure:**
- **Middle Band**: 20-period Simple Moving Average
- **Upper Band**: Middle band + (2 × standard deviation)
- **Lower Band**: Middle band - (2 × standard deviation)

**Key Patterns:**
1. **The Squeeze**: Bands contract, indicating low volatility and potential breakout
2. **Band Walk**: Price rides along upper/lower band in strong trends
3. **Double Bottom/Top**: Price touches lower/upper band twice, signaling reversal

**%B Indicator:**
%B shows where price is relative to the bands:
- Above 1: Price is above upper band (overbought)
- Below 0: Price is below lower band (oversold)
- 0.5: Price is at the middle band

**Trading Strategies:**
- **Mean Reversion**: Buy at lower band, sell at upper band in ranging markets
- **Breakout Trading**: Watch for squeeze followed by expansion
- **Trend Confirmation**: In uptrends, price should stay above middle band

**Pro Tips:**
- Bollinger Bands are not absolute buy/sell signals
- Combine with RSI or MACD for confirmation
- Adjust periods and standard deviations based on asset volatility`
    },
    {
        id: 4,
        title: 'ATR: Average True Range for Volatility Measurement',
        author: 'Risk Management Desk',
        date: '2026-01-22',
        category: 'Volatility Indicators',
        summary: 'Understand volatility measurement using ATR and its practical applications.',
        content: `Average True Range (ATR) is a technical indicator that measures market volatility by decomposing the entire range of an asset price for a specific period.

**Calculation:**
ATR is the average of True Range over a specified period (typically 14):
- True Range = max of:
  - Current High - Current Low
  - |Current High - Previous Close|
  - |Current Low - Previous Close|

**Practical Applications:**
1. **Position Sizing**: Use ATR to determine appropriate position sizes based on volatility
2. **Stop Loss Placement**: Set stops at 2-3× ATR from entry to avoid premature exits
3. **Profit Targets**: Use ATR multiples to set realistic profit targets
4. **Breakout Confirmation**: High ATR confirms strong breakouts

**ATR Percentage:**
ATR% = (ATR / Current Price) × 100
- Helps compare volatility across different price levels
- Useful for comparing volatility between different stocks

**Trading with ATR:**
- **Low ATR**: Market is quiet, potential breakout ahead
- **High ATR**: Market is volatile, use wider stops
- **Increasing ATR**: Trend is strengthening
- **Decreasing ATR**: Trend is weakening or consolidating

**Risk Management:**
- Never risk more than 1-2% of capital per trade
- Use ATR to calculate position size: Risk Amount / (ATR × Multiplier)
- Adjust strategy based on current volatility environment`
    },
    {
        id: 5,
        title: 'Simple Moving Averages (SMA): Trend Identification',
        author: 'Technical Analysis Team',
        date: '2026-01-24',
        category: 'Trend Indicators',
        summary: 'Learn how moving averages smooth price data to identify trends.',
        content: `Simple Moving Averages (SMA) are one of the most fundamental technical indicators, calculating the average price over a specific number of periods.

**Common Periods:**
- **Short-term**: 10, 20 periods (intraday to swing trading)
- **Medium-term**: 50 periods (swing to position trading)
- **Long-term**: 100, 200 periods (position trading, trend identification)

**Key Concepts:**
1. **Price Above SMA**: Generally bullish
2. **Price Below SMA**: Generally bearish
3. **SMA Slope**: Rising SMA indicates uptrend, falling indicates downtrend

**Golden Cross & Death Cross:**
- **Golden Cross**: 50 SMA crosses above 200 SMA (bullish signal)
- **Death Cross**: 50 SMA crosses below 200 SMA (bearish signal)

**Trading Strategies:**
1. **Crossover Strategy**: Buy when price crosses above SMA, sell when it crosses below
2. **Multiple SMA**: Use 20/50/200 SMAs to identify trend strength
3. **Dynamic Support/Resistance**: SMAs often act as support in uptrends, resistance in downtrends

**SMA vs EMA:**
- SMA gives equal weight to all periods
- EMA (Exponential Moving Average) gives more weight to recent prices
- EMA reacts faster to price changes but can generate more false signals

**Best Practices:**
- Use longer periods for less noise but more lag
- Combine with volume for confirmation
- Don't use SMAs alone; combine with momentum indicators
- Be aware of whipsaws in sideways markets`
    },
    {
        id: 6,
        title: 'Candlestick Patterns: Reading Market Psychology',
        author: 'Price Action Experts',
        date: '2026-01-26',
        category: 'Price Action',
        summary: 'Explore common candlestick patterns and their significance in trading.',
        content: `Candlestick patterns reveal market psychology and potential price reversals. Originating from 18th century Japanese rice traders, they remain highly relevant today.

**Anatomy of a Candlestick:**
- **Body**: Range between open and close
- **Wicks/Shadows**: High and low of the period
- **Color**: Green/White (close > open), Red/Black (close < open)

**Reversal Patterns:**

**1. Doji**
- Open and close are nearly equal
- Indicates indecision
- More significant at support/resistance levels

**2. Hammer**
- Small body at top, long lower wick
- Appears at downtrend bottom
- Bullish reversal signal

**3. Shooting Star**
- Small body at bottom, long upper wick
- Appears at uptrend top
- Bearish reversal signal

**4. Engulfing Pattern**
- Bullish: Large green candle engulfs previous red candle
- Bearish: Large red candle engulfs previous green candle
- Strong reversal signal

**5. Morning/Evening Star**
- Three-candle pattern
- Morning Star: Bullish reversal at bottom
- Evening Star: Bearish reversal at top

**Continuation Patterns:**
- **Rising/Falling Three Methods**: Trend continuation
- **Marubozu**: Strong trend continuation (no wicks)

**Trading Tips:**
1. Always confirm with volume and other indicators
2. Context matters: patterns at key levels are more reliable
3. Wait for confirmation candle before entering
4. Use patterns in conjunction with support/resistance
5. Practice pattern recognition on historical charts

**Common Mistakes:**
- Trading every pattern without context
- Ignoring the overall trend
- Not waiting for confirmation
- Using patterns in isolation without other technical analysis`
    },
    {
        id: 7,
        title: 'Support and Resistance: Foundation of Technical Analysis',
        author: 'Market Structure Team',
        date: '2026-01-27',
        category: 'Price Action',
        summary: 'Understanding key price levels where buying and selling pressure converge.',
        content: `Support and resistance are fundamental concepts in technical analysis, representing price levels where the forces of supply and demand meet.

**Support:**
- Price level where buying pressure overcomes selling pressure
- Acts as a "floor" preventing further decline
- Previous lows often become support levels

**Resistance:**
- Price level where selling pressure overcomes buying pressure
- Acts as a "ceiling" preventing further rise
- Previous highs often become resistance levels

**Role Reversal:**
When price breaks through resistance, that level often becomes new support (and vice versa). This is one of the most reliable concepts in technical analysis.

**Identifying Support/Resistance:**
1. **Historical Price Levels**: Previous highs and lows
2. **Round Numbers**: Psychological levels (e.g., 1000, 5000)
3. **Moving Averages**: Dynamic support/resistance
4. **Trendlines**: Diagonal support/resistance
5. **Fibonacci Levels**: 38.2%, 50%, 61.8% retracements

**Strength Factors:**
- **Number of Touches**: More touches = stronger level
- **Volume**: High volume at a level increases significance
- **Time**: Older levels that still hold are more significant
- **Spacing**: Levels with more space between them are stronger

**Trading Strategies:**
1. **Bounce Trading**: Buy at support, sell at resistance
2. **Breakout Trading**: Enter when price breaks through with volume
3. **Pullback Trading**: Enter on retest after breakout

**False Breakouts:**
- Price briefly breaks level but quickly reverses
- Often caused by stop-loss hunting
- Wait for confirmation (close beyond level, increased volume)

**Pro Tips:**
- Think of support/resistance as zones, not exact lines
- Combine with candlestick patterns for better entries
- Use multiple timeframes to identify key levels
- Always consider the overall trend`
    },
    {
        id: 8,
        title: 'Volume Analysis: Confirming Price Movements',
        author: 'Trading Volume Desk',
        date: '2026-01-28',
        category: 'Volume Indicators',
        summary: 'Learn how volume confirms trends and signals potential reversals.',
        content: `Volume is the number of shares or contracts traded in a security or market. It's a crucial confirmation tool that validates price movements.

**Key Principles:**
1. **Volume Confirms Trends**: Rising prices with increasing volume confirm uptrend
2. **Volume Precedes Price**: Volume often increases before significant price moves
3. **Low Volume = Weak Move**: Price changes on low volume are less reliable

**Volume Patterns:**

**1. Volume Surge**
- Sudden spike in volume
- Indicates strong interest and potential trend change
- Most significant at support/resistance levels

**2. Volume Dry-Up**
- Decreasing volume
- Suggests lack of conviction
- Often precedes reversals or consolidation

**3. Climax Volume**
- Extremely high volume at trend extremes
- Signals potential exhaustion and reversal
- Often seen at market tops/bottoms

**Volume Indicators:**

**On-Balance Volume (OBV):**
- Cumulative volume indicator
- Rising OBV confirms uptrend
- Divergence between OBV and price signals reversal

**Volume-Weighted Average Price (VWAP):**
- Average price weighted by volume
- Institutional traders use it as benchmark
- Price above VWAP is bullish, below is bearish

**Relative Volume:**
- Current volume compared to average volume
- Relative volume > 1.5 indicates high interest
- Useful for identifying unusual activity

**Trading Applications:**
1. **Breakout Confirmation**: Valid breakouts have 50-100% above average volume
2. **Trend Strength**: Increasing volume in trend direction = strong trend
3. **Reversal Signals**: High volume at extremes suggests exhaustion

**Volume in Different Markets:**
- **Stocks**: Higher volume = more liquidity and reliability
- **Forex**: Volume data less reliable (decentralized market)
- **Crypto**: 24/7 trading requires volume analysis across time zones

**Common Mistakes:**
- Ignoring volume when analyzing price
- Trading breakouts without volume confirmation
- Not considering relative volume (comparing to average)
- Focusing only on price without volume context

**Best Practices:**
- Always check volume when price makes significant moves
- Use volume with price action and indicators
- Look for volume divergences as early warning signals
- Consider time of day (volume patterns vary throughout trading day)`
    }
]

export default function Articles() {
    const navigate = useNavigate()
    const [expandedId, setExpandedId] = useState(null)
    const [selectedCategory, setSelectedCategory] = useState('All')

    const categories = ['All', ...new Set(articles.map(a => a.category))]

    const filteredArticles = selectedCategory === 'All'
        ? articles
        : articles.filter(a => a.category === selectedCategory)

    const toggleArticle = (id) => {
        setExpandedId(expandedId === id ? null : id)
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-[#0a0a0f] via-[#0f0f15] to-[#0a0a0f] text-white">
            {/* Header */}
            <div className="border-b border-[#1f1f24] bg-[#0a0a0f]/80 backdrop-blur-sm sticky top-0 z-50">
                <div className="max-w-7xl mx-auto px-6 py-4">
                    <div className="flex items-center space-x-3">
                        <button
                            onClick={() => navigate('/forecast')}
                            className="p-2 hover:bg-[#1f1f24] rounded-lg transition-all"
                        >
                            <ArrowLeft className="w-5 h-5" />
                        </button>
                        <div className="w-10 h-10 bg-gradient-to-br from-[#1cd4a8] to-[#15a67e] rounded-lg flex items-center justify-center shadow-lg shadow-[#1cd4a8]/20">
                            <Book className="w-6 h-6 text-white" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold bg-gradient-to-r from-[#1cd4a8] to-[#15e6b1] bg-clip-text text-transparent">
                                Technical Analysis Articles
                            </h1>
                            <p className="text-xs text-gray-400">Learn from expert insights and guides</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Main Content */}
            <div className="max-w-7xl mx-auto px-6 py-8">
                {/* Category Filter */}
                <div className="mb-6 flex flex-wrap gap-2">
                    {categories.map(cat => (
                        <button
                            key={cat}
                            onClick={() => setSelectedCategory(cat)}
                            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${selectedCategory === cat
                                    ? 'bg-[#1cd4a8] text-black'
                                    : 'bg-[#0f0f12] border border-[#1f1f24] text-gray-300 hover:border-[#1cd4a8]/50'
                                }`}
                        >
                            {cat}
                        </button>
                    ))}
                </div>

                {/* Articles List */}
                <div className="space-y-4">
                    {filteredArticles.map(article => (
                        <div
                            key={article.id}
                            className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl overflow-hidden hover:border-[#1cd4a8]/50 transition-all"
                        >
                            <div
                                className="p-6 cursor-pointer"
                                onClick={() => toggleArticle(article.id)}
                            >
                                <div className="flex items-start justify-between mb-3">
                                    <div className="flex-1">
                                        <div className="flex items-center space-x-2 mb-2">
                                            <span className="px-2 py-1 bg-[#1cd4a8]/20 text-[#1cd4a8] text-xs font-medium rounded">
                                                {article.category}
                                            </span>
                                            <span className="text-xs text-gray-500">{article.date}</span>
                                        </div>
                                        <h2 className="text-xl font-bold text-white mb-2">{article.title}</h2>
                                        <p className="text-sm text-gray-400 mb-2">{article.summary}</p>
                                        <p className="text-xs text-gray-500">By {article.author}</p>
                                    </div>
                                    <button className="ml-4 p-2 hover:bg-[#1f1f24] rounded-lg transition-all">
                                        {expandedId === article.id ? (
                                            <ChevronUp className="w-5 h-5 text-[#1cd4a8]" />
                                        ) : (
                                            <ChevronDown className="w-5 h-5 text-gray-400" />
                                        )}
                                    </button>
                                </div>
                            </div>

                            {expandedId === article.id && (
                                <div className="px-6 pb-6 border-t border-[#1f1f24] pt-6">
                                    <div className="prose prose-invert max-w-none">
                                        {article.content.split('\n\n').map((paragraph, idx) => {
                                            if (paragraph.startsWith('**') && paragraph.endsWith('**')) {
                                                return (
                                                    <h3 key={idx} className="text-lg font-bold text-[#1cd4a8] mt-4 mb-2">
                                                        {paragraph.replace(/\*\*/g, '')}
                                                    </h3>
                                                )
                                            }
                                            if (paragraph.startsWith('**')) {
                                                const parts = paragraph.split('**')
                                                return (
                                                    <p key={idx} className="text-gray-300 mb-3 leading-relaxed">
                                                        {parts.map((part, i) =>
                                                            i % 2 === 1 ? (
                                                                <strong key={i} className="text-white font-semibold">{part}</strong>
                                                            ) : (
                                                                <span key={i}>{part}</span>
                                                            )
                                                        )}
                                                    </p>
                                                )
                                            }
                                            if (paragraph.match(/^\d+\./)) {
                                                return (
                                                    <p key={idx} className="text-gray-300 mb-2 ml-4 leading-relaxed">
                                                        {paragraph}
                                                    </p>
                                                )
                                            }
                                            if (paragraph.startsWith('-')) {
                                                return (
                                                    <p key={idx} className="text-gray-300 mb-2 ml-4 leading-relaxed">
                                                        • {paragraph.substring(1).trim()}
                                                    </p>
                                                )
                                            }
                                            return (
                                                <p key={idx} className="text-gray-300 mb-3 leading-relaxed">
                                                    {paragraph}
                                                </p>
                                            )
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    )
}

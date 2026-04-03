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
        id: 9,
        title: 'Complete Candlestick Patterns Guide for Price Action Trading',
        author: 'Price Action Experts',
        date: '2026-02-01',
        category: 'Price Action',
        summary: 'Master all major candlestick patterns: DOJI, HAMMER, SHOOTINGSTAR, ENGULFING, MORNINGSTAR, EVENINGSTAR.',
        content: `Candlestick patterns are the foundation of price action trading, revealing market psychology and potential reversals through the arrangement of open, high, low, and close prices.

**What You\'ll Learn:**
This article explores the six major candlestick patterns and how they\'re calculated, detected, and used in TradeSight\'s price action analysis.

**The Six Patterns in TradeSight:**

**1. DOJI Pattern**
Definition: A candlestick where the open and close prices are virtually identical
Market Psychology: Indecision between buyers and sellers

Characteristics:
- Small or non-existent body
- Can have long wicks above and below
- Represents a balance of power

Trading Application:
- Appears at crucial turning points
- Most significant at support/resistance levels
- At resistance = bearish signal, at support = bullish signal
- Confirm with volume - low volume DOJI is less meaningful

**2. HAMMER Pattern**
Definition: Small body at the top, long lower wick, minimal upper wick

Characteristics:
- Body should be in upper half of range
- Lower wick is at least 2x body height
- Appears after downtrend
- Like a hammer, it "hammers" down the price then bounces back

Trading Application:
- Bullish reversal signal
- Most effective at support levels
- Look for volume spike for confirmation
- Wait for next candle to confirm the reversal

**3. SHOOTING STAR Pattern**
Definition: Small body at the bottom, long upper wick, minimal lower wick

Characteristics:
- Inverse of hammer
- Body should be in lower half of range
- Upper wick is at least 2x body height
- Appears after uptrend
- Shows buyers can't sustain higher prices

Trading Application:
- Bearish reversal signal
- Most effective at resistance levels
- Needs confirmation from next candle
- Volume confirmation increases reliability

**4. ENGULFING Pattern**
Definition: Two-candle pattern where the second candle completely engulfs the first

Bullish Engulfing:
- First candle is down (red)
- Second candle is up (green) and larger
- Shows shift from seller control to buyer control
- More reliable at support levels

Bearish Engulfing:
- First candle is up (green)
- Second candle is down (red) and larger
- Shows shift from buyer control to seller control
- More reliable at resistance levels

Trading Application:
- One of the most reliable reversal patterns
- Strong at support/resistance
- High volume engulfing is more significant
- Consider the larger trend context

**5. MORNING STAR Pattern**
Definition: Three-candle bullish reversal pattern

Structure:
- Candle 1: Down candle (bearish)
- Candle 2: Small body, can be up or down (gap down)
- Candle 3: Up candle (bullish), closes above midpoint of first candle

Trading Application:
- Indicates trend reversal from down to up
- Found at bottoms after downtrends
- Represents shift in momentum
- Confirm with volume on third candle

**6. EVENING STAR Pattern**
Definition: Three-candle bearish reversal pattern

Structure:
- Candle 1: Up candle (bullish)
- Candle 2: Small body, can be up or down (gap up)
- Candle 3: Down candle (bearish), closes below midpoint of first candle

Trading Application:
- Indicates trend reversal from up to down
- Found at tops after uptrends
- Shows loss of momentum
- Confirm with volume on third candle

**How to Use These in TradeSight:**

1. **Enable Candlestick Patterns**: Check "Candlestick Patterns" in Feature Selector
2. **Interpret the Values**: Value > 0 = Bullish Pattern, Value < 0 = Bearish Pattern
3. **Combine with Price**: Use patterns at support/resistance for better signals
4. **Confirm with Volume**: High volume confirms pattern strength
5. **Look at Context**: Patterns are more reliable in trending markets

**Common Mistakes to Avoid:**
- Trading patterns in isolation without other indicators
- Ignoring the overall trend
- Not waiting for confirmation
- Placing trades without volume confirmation
- Not considering support/resistance context

**Pattern Reliability Ranking:**
1. Engulfing - High reliability
2. Hammer/Shooting Star - High when at key levels
3. Morning/Evening Star - Medium reliability
4. DOJI - Medium (context dependent)

**Pro Tips:**
- Wait for pattern completion before entering
- Use multiple timeframes for confirmation
- Combine with moving averages and support/resistance
- Track your results with specific patterns
- High volume at pattern area increases reliability

**Market Context Matters:**
- In strong trends, patterns are less reliable
- In ranging markets, patterns work better
- After breakouts, patterns can mean consolidation
- Use patterns as part of a complete trading system`
    },
    {
        id: 10,
        title: 'RSI (Relative Strength Index): Momentum Trading Guide',
        author: 'Momentum Trading Desk',
        date: '2026-02-02',
        category: 'Momentum Indicators',
        summary: 'Master RSI for identifying overbought/oversold conditions and divergences in price action trading.',
        content: `The Relative Strength Index (RSI) is one of the most widely used momentum indicators, oscillating between 0 and 100 to measure buying and selling pressure.

**Understanding RSI Basics:**

**Calculation:**
RSI = 100 - [100 / (1 + (Average Gain / Average Loss))]
- Period: 14 (default, can be adjusted)
- Measures momentum on a scale of 0-100
- Faster periods (7) = more sensitive
- Slower periods (21) = less sensitive

**Key Levels:**
- 0-30: Oversold (potential buy signal)
- 30-70: Neutral zone
- 70-100: Overbought (potential sell signal)

**The Psychology Behind RSI:**
- RSI > 70 suggests more buyers are exhausted (sell pressure building)
- RSI < 30 suggests more sellers are exhausted (buy pressure building)
- RSI at extremes doesn't mean immediate reversal (can stay extreme in strong trends)

**RSI Trading Strategies:**

**1. Overbought/Oversold Strategy**
- Buy when RSI < 30 (oversold)
- Sell when RSI > 70 (overbought)
- Exit when RSI crosses back through 50

Best For: Ranging markets, not trending markets
Reliability: 60-70%

**2. Divergence Strategy**
Bullish Divergence:
- Price makes new low, but RSI makes higher low
- Indicates weakening downside momentum
- Often precedes uptrend reversal

Bearish Divergence:
- Price makes new high, but RSI makes lower high
- Indicates weakening upside momentum
- Often precedes downtrend reversal

Best For: Identifying potential reversals at trend peaks/troughs
Reliability: 70-80% (very reliable when combined with price action)

**3. Support/Resistance Levels with RSI**
- RSI 50 often acts as dynamic support/resistance
- RSI trending above 50 indicates bullish momentum
- RSI trending below 50 indicates bearish momentum

**4. RSI Centerline Crossover**
- Buy when RSI crosses above 50 (in uptrend)
- Sell when RSI crosses below 50 (in downtrend)
- Useful for trend confirmation

**Advanced RSI Concepts:**

**RSI Failure Swings:**
- Failed break below 30 and resistance = bullish
- Failed break above 70 and support = bearish
- Shows weakness in momentum direction

**RSI Trending:**
- Strong uptrend: RSI stays consistently > 50 and frequently > 70
- Strong downtrend: RSI stays consistently < 50 and frequently < 30
- Weak trend: RSI oscillates around 50

**Composite RSI Analysis:**
- RSI on multiple timeframes
- Daily RSI overbought + hourly RSI oversold = strong buy signal
- Use multiple timeframes for confluence

**How to Use RSI in TradeSight:**

1. **Enable Momentum Indicators**: Check this in Feature Selector
2. **Read the RSI Value**: Latest RSI value shown in features
3. **Identify Extremes**: RSI > 70 or < 30
4. **Spot Divergences**: Compare price movement with RSI direction
5. **Confirm Trends**: RSI > 50 in uptrends, < 50 in downtrends

**RSI Period Selection:**
- RSI(7): Very sensitive, more false signals
- RSI(14): Standard, good balance
- RSI(21): Less sensitive, fewer signals but more reliable

**Common Mistakes:**
- Trading overbought/oversold without considering trend
- Ignoring divergences (most reliable RSI signals)
- Not using volume confirmation
- Using same RSI level for all stocks (adjusted for volatility)
- Trading purely on RSI without price action

**RSI + Price Action Integration:**
- RSI divergence at resistance = very strong sell signal
- RSI divergence at support = very strong buy signal
- Candlestick patterns with RSI confirmation = high probability trades
- Combine RSI extremes with support/resistance levels

**Pro Tips:**
- RSI > 70 in uptrend is normal, don't short
- RSI < 30 in downtrend is normal, don't buy
- Divergences are most reliable RSI signals
- Use RSI to confirm, not as sole indicator
- Track RSI behavior on your favorite stocks

**Timeframe Considerations:**
- Daily RSI good for position trading
- 4-hour RSI good for swing trading
- Hourly RSI good for day trading
- Combine multiple timeframes for confirmation`
    },
    {
        id: 11,
        title: 'MACD (Moving Average Convergence Divergence): Advanced Trend Trading',
        author: 'Trend Trading Specialists',
        date: '2026-02-03',
        category: 'Momentum Indicators',
        summary: 'Master MACD for identifying trend changes, momentum shifts, and convergence/divergence patterns.',
        content: `MACD is one of the most powerful trend-following momentum indicators, combining moving averages with oscillator concepts to identify trend changes and momentum shifts.

**Understanding MACD Components:**

**1. MACD Line**
- Calculation: 12-period EMA - 26-period EMA
- Shows the difference between two moving averages
- Faster (12-period) minus Slower (26-period)
- Represents momentum and trend direction

**2. Signal Line**
- Calculation: 9-period EMA of MACD line
- Used as confirmation line
- MACD crossing above = bullish signal
- MACD crossing below = bearish signal

**3. Histogram**
- Calculation: MACD line - Signal line
- Visual representation of convergence/divergence
- Increasing bars in same direction = strengthening trend
- Decreasing bars = weakening trend

**Core MACD Signals:**

**1. Crossover Strategy (Most Common)**
MACD Bullish Cross:
- MACD line crosses above Signal line
- Subscribe = buy signal in uptrend
- Especially strong when histogram is positive and increasing

MACD Bearish Cross:
- MACD line crosses below Signal line
- Signal = sell signal in downtrend
- Especially strong when histogram is negative and decreasing

Reliability: 60-70% standalone, 85%+ with confirmation

**2. Zero Line Crossover**
MACD Above Zero Line:
- Shows positive momentum
- 12-period EMA above 26-period EMA
- Indicates bullish trend

MACD Below Zero Line:
- Shows negative momentum
- 12-period EMA below 26-period EMA
- Indicates bearish trend

Signal Impact:
- MACD crossover above zero = strong bullish
- MACD crossover below zero = strong bearish

**3. Divergence Strategy**
Bullish Divergence:
- Price makes new low, MACD makes higher low
- MACD histogram less negative = momentum weakening
- Predicts uptrend reversal
- Reliability: 70-80%

Bearish Divergence:
- Price makes new high, MACD makes lower high
- MACD histogram less positive = momentum weakening
- Predicts downtrend reversal
- Reliability: 70-80%

**4. Histogram Analysis**
Expanding Histogram:
- Bars getting larger
- Indicates strengthening trend
- Momentum accelerating

Contracting Histogram:
- Bars getting smaller
- Indicates weakening trend
- Momentum decelerating

Histogram Sign Change:
- Switch from positive to negative
- Indicates potential trend reversal
- Often precedes crossover signal

**Advanced MACD Strategies:**

**Double MACD:**
- Use MACD on two different timeframes
- Daily MACD + 4-hour MACD
- Both in same direction = strong confirmation
- Opposite directions = caution, potential reversal

**MACD + RSI Combination:**
- MACD for trend identification
- RSI for momentum confirmation
- MACD bullish cross + RSI < 70 = safe buy signal
- MACD bearish cross + RSI > 30 = safe sell signal

**MACD Centerline Trading:**
- In uptrend, buy pullbacks to MACD zero line
- In downtrend, sell bounces to MACD zero line
- Stay in trade as long as MACD is on right side of zero

**Hidden Divergence:**
- Price and MACD both trending
- MACD makes higher high/low in line with trend
- Indicates trend continuation, not reversal

**How to Use MACD in TradeSight:**

1. **Enable Momentum Indicators**: Check in Feature Selector
2. **Monitor MACD Values**: Latest MACD line, signal line, histogram values
3. **Identify Trends**: MACD and signal line position relative to zero
4. **Spot Crossovers**: When MACD crosses signal line
5. **Check Divergences**: Compare price action with MACD direction
6. **Analyze Histogram**: Growing/shrinking bars and positive/negative values

**MACD Sensitivity Adjustments:**
- More sensitive: Use 10-20-5 instead of 12-26-9
- Less sensitive: Use 15-30-10 instead of 12-26-9
- Shorter signal line = quicker signals but more false signals

**Common MACD Mistakes:**
- Trading crossovers in choppy/ranging markets
- Ignoring the larger trend context
- Not waiting for histogram confirmation
- Using MACD as sole trading indicator
- Not adjusting parameters for different volatility

**MACD Reliability by Condition:**

Very Reliable:
- Divergence at trend extremes
- Zero line crossover with histogram expansion
- Double MACD confirmation on multiple timeframes

Moderately Reliable:
- Simple MACD/signal line crossovers
- Histogram expansion/contraction

Less Reliable:
- MACD in choppy, ranging markets
- Crossovers without volume confirmation
- Lone MACD signals without other confirmation

**Pro Tips for MACD Trading:**
- MACD works best in trending markets (not ranges)
- Wait for histogram expansion before entering
- Divergences are strongest signals
- Use higher timeframes (daily/weekly) for position trading
- Combine with support/resistance for entries
- Volume confirmation strengthens MACD signals
- Consider the overall trend context

**Integration with TradeSight:**
- Use MACD with candlestick patterns
- Combine MACD signals with support/resistance
- MACD divergence at key levels = strongest signal
- MACD histogram inversion signals momentum shift
- Use for both entry timing and trend confirmation`
    },
    {
        id: 12,
        title: 'ATR & Bollinger Bands: Volatility Trading Mastery',
        author: 'Volatility Trading Team',
        date: '2026-02-04',
        category: 'Volatility Indicators',
        summary: 'Complete guide to ATR and Bollinger Bands for measuring volatility and identifying trading ranges.',
        content: `Volatility indicators measure market turbulence and help traders adapt their strategies to different market conditions. ATR and Bollinger Bands are essential tools for risk management and trading range identification.

**ATR (Average True Range) Deep Dive:**

**What is True Range?**
- Daily range = High - Low
- True Range = Maximum of:
  - High - Low
  - |High - Previous Close|
  - |Low - Previous Close|
- Accounts for gaps and limit moves

**ATR Calculation:**
- ATR = 14-period Average of True Range
- Measures volatility independent of price direction
- Higher ATR = more volatile, wider ranges expected
- Lower ATR = less volatile, tighter ranges expected

**Volatility by ATR Classification:**
- ATR Rank > 80% = High volatility environment
- ATR Rank 20-80% = Normal volatility
- ATR Rank < 20% = Low volatility environment

**ATR Trading Applications:**

**1. Position Sizing (Risk Management)**
Position Size = Account Risk / (ATR × Multiplier)
- Account Risk = 1-2% of trading capital
- Multiplier = How many ATRs for stop loss (2-3x typical)
- Example: $10,000 account, ATR = 50, Risk = $100
  Position Size = $100 / (50 × 2) = 1 contract

**2. Stop Loss Placement**
Entry-based Stops:
- Stop = Entry ± (2 × ATR)
- Gives trade room to breathe
- Prevents whipsaws from normal volatility
- More reliable than fixed pip stops

Trend-based Stops:
- Place stop below swing low + ATR
- Dynamic stops that adjust to volatility
- Trailing stop = Price - (2 × ATR)

**3. Profit Target Setting**
Risk/Reward Strategy:
- Target = Entry + (3 × ATR)
- Creates favorable risk/reward ratio
- Matches position sizing with profit potential

**4. Breakout Confirmation**
High ATR + Breakout:
- Indicates strong, sustainable breakout
- More likely to continue vs range expansion
- Confirms breakout direction

Low ATR + Breakout:
- Weak breakout, likely to reverse
- May be fake-out
- Requires additional confirmation

**5. Trading Range Identification**
High ATR Range:
- High - Low = 2-3 × ATR
- Expect wide intraday ranges
- Use wider stops and larger targets

Low ATR Range:
- High - Low < ATR
- Expect tight ranges
- Use tighter stops and smaller targets

**ATR Indicator Values:**
ATR % = (ATR / Current Price) × 100
- Shows ATR as percentage of price
- Useful for comparing across different price levels
- Stock A ATR% 2% vs Stock B ATR% 5%
- Stock B is more volatile

**Bollinger Bands Complete Guide:**

**Structure:**
- Middle Band: 20-period Simple Moving Average
- Upper Band: Middle + (2 × 20-period Standard Deviation)
- Lower Band: Middle - (2 × 20-period Standard Deviation)

**Key Properties:**
- Bands expand in volatile markets
- Bands contract in calm markets (The Squeeze)
- Price typically stays within bands in trending markets
- About 95% of price action within the bands

**Bollinger Bands Patterns:**

**1. The Squeeze**
- Bands converge very close together
- Indicates low volatility
- Precedes explosive move
- Strongest pattern in Bollinger Bands

**2. Band Walk**
- Price rides upper band in uptrend
- Price rides lower band in downtrend
- Indicates strong, persistent trend
- Not a sell signal (counter to common misconception)

**3. Bounce Trading**
- Buy at lower band in uptrend
- Sell at upper band in downtrend
- In ranging markets, very profitable
- Less reliable in strong trends

**4. Double Bottom/Top**
- Price touches lower band twice = bullish
- Price touches upper band twice = bearish
- Signals reversal potential
- Most reliable at support/resistance levels

**5. %B Indicator:**
%B = (Price - Lower Band) / (Upper Band - Lower Band)
- 0 = Price at lower band (oversold)
- 0.5 = Price at middle band
- 1 = Price at upper band (overbought)
- > 1 = Price above upper band
- < 0 = Price below lower band

%B Signals:
- %B > 1 = Overbought, pullback likely
- %B < 0 = Oversold, bounce likely
- %B = 0.5 = Support/resistance at middle band

**Bollinger Bands Trading Strategies:**

**1. Mean Reversion Strategy**
- Buy when price touches lower band
- Target = middle band (20 SMA)
- Works best in ranging markets
- Stop loss = close outside band on opposite side

**2. Momentum Strategy**
- In uptrend, buy breakout above upper band
- Target = upper band + (Upper Band - Middle Band)
- Works in strong trending markets
- Stop loss = below middle band

**3. Volatility Squeeze Play**
- Identify squeeze (bands very close)
- Wait for breakout (usually sudden and sharp)
- Trade in breakout direction
- Very high probability trade

**4. Channel Trading**
- Upper band = resistance
- Lower band = support
- Trade bounces between bands
- Exit on breakout

**How to Use These in TradeSight:**

1. **Enable Volatility Indicators**: Check in Feature Selector
2. **Read ATR % Value**: Understand current volatility level
3. **Position Size Accordingly**: High ATR = larger stops, lower ATR = tighter stops
4. **Identify Bollinger Band Patterns**: Squeeze, band walk, bounces
5. **Combine Both**: High ATR + band squeeze = strongest continuation signal

**ATR Best Practices:**
- Use ATR for position sizing before entering any trade
- Scale position size up when ATR is low (risk is decreasing)
- Scale position size down when ATR is high (risk is increasing)
- Don't ignore ATR in favor of fixed stops
- ATR helps prevent major losses in volatile markets

**Bollinger Bands Best Practices:**
- Use bands as dynamic support/resistance, not hard levels
- Combine with price action at bands
- Mean reversion works in ranging markets only
- Don't short just because price is above upper band
- Don't go long just because price is below lower band
- Squeeze + breakout is highest probability signal

**ATR + Bollinger Bands Integration:**
- High ATR + band squeeze = explosive move likely
- ATR declining but bands wide = consolidation likely
- ATR expanding + price above upper band = strong uptrend
- Place stops at 1-2 × ATR from price
- Use bands for support/resistance, ATR for position sizing

**Common Volatility Trading Mistakes:**
- Ignoring volatility environment before trading
- Using fixed stops in highly variable volatility
- Trading mean reversion in trending markets
- Shorting just because of overbought signals
- Not considering volatility regime changes
- Trading without appropriate position sizing

**Volatility Environment Strategy Adjustment:**
- Low Volatility (ATR low): Use tighter stops, expect less movement
- Normal Volatility (ATR moderate): Standard stop and target sizing
- High Volatility (ATR high): Use wider stops, expect large moves
- Increasing Volatility: Breakout traders adapt
- Decreasing Volatility: Range traders adapt`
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

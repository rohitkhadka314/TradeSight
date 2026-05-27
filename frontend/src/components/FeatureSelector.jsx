import React from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'

const FeatureSelector = ({ 
  selectedFeatures, 
  onFeatureChange, 
  expanded = false,
  onExpandChange 
}) => {
  const features = [
    {
      key: 'candlestick_patterns',
      label: 'Candlestick Patterns',
      description: 'DOJI, HAMMER, SHOOTINGSTAR, ENGULFING, MORNINGSTAR, EVENINGSTAR',
      category: 'Price Action',
      icon: '🕯️'
    },
    {
      key: 'momentum_indicators',
      label: 'Momentum Indicators',
      description: 'RSI (Relative Strength Index) and MACD (Moving Average Convergence Divergence)',
      category: 'Technical',
      icon: '📈'
    },
    {
      key: 'volatility_indicators',
      label: 'Volatility Indicators',
      description: 'ATR (Average True Range) and Bollinger Bands',
      category: 'Technical',
      icon: '📊'
    },
    {
      key: 'support_resistance',
      label: 'Support & Resistance',
      description: 'SMA (Simple Moving Averages) and Donchian Channels',
      category: 'Technical',
      icon: '🎯'
    },
    {
      key: 'volume_indicators',
      label: 'Volume Indicators',
      description: 'Volume SMA and Relative Volume',
      category: 'Technical',
      icon: '📌'
    }
  ]

  const handleToggle = (featureKey) => {
    onFeatureChange({
      ...selectedFeatures,
      [featureKey]: !selectedFeatures[featureKey]
    })
  }

  const allSelected = Object.values(selectedFeatures).every(v => v === true)
  const noneSelected = Object.values(selectedFeatures).every(v => v === false)

  const handleSelectAll = () => {
    const newState = {}
    features.forEach(f => {
      newState[f.key] = !allSelected
    })
    onFeatureChange(newState)
  }

  return (
    <div className="bg-[#0f0f12] rounded-lg border border-[#1f1f24] overflow-hidden">
      {/* Header */}
      <button
        type="button"
        onClick={() => onExpandChange(!expanded)}
        className="w-full px-4 py-3 flex items-center justify-between hover:bg-[#15151a] transition-colors"
      >
        <div className="flex items-center space-x-3">
          <span className="text-lg">🔧</span>
          <div className="text-left">
            <h3 className="font-semibold text-white">Price Action Features</h3>
            <p className="text-xs text-gray-400">
              {Object.values(selectedFeatures).filter(v => v).length} of {features.length} selected
            </p>
          </div>
        </div>
        {expanded ? (
          <ChevronUp className="w-5 h-5 text-gray-400" />
        ) : (
          <ChevronDown className="w-5 h-5 text-gray-400" />
        )}
      </button>

      {/* Expanded Content */}
      {expanded && (
        <div className="border-t border-[#1f1f24] p-4 space-y-3">
          {/* Select All / Deselect All */}
          <div className="mb-4 pb-4 border-b border-[#1f1f24]">
            <button
              type="button"
              onClick={handleSelectAll}
              className="text-sm text-[#1cd4a8] hover:text-[#15e6b1] font-medium transition-colors"
            >
              {allSelected ? 'Deselect All' : 'Select All'}
            </button>
          </div>

          {/* Feature Checkboxes */}
          <div className="space-y-3">
            {features.map((feature) => (
              <label
                key={feature.key}
                className="flex items-start space-x-3 p-3 rounded-lg hover:bg-[#15151a] cursor-pointer transition-colors group"
              >
                {/* Checkbox */}
                <div className="flex items-center flex-shrink-0 pt-1">
                  <input
                    type="checkbox"
                    checked={selectedFeatures[feature.key] || false}
                    onChange={() => handleToggle(feature.key)}
                    className="w-4 h-4 rounded border-[#1f1f24] bg-[#0a0a0f] text-[#1cd4a8] cursor-pointer"
                  />
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center space-x-2">
                    <span className="text-base flex-shrink-0">{feature.icon}</span>
                    <h4 className="font-medium text-white group-hover:text-[#1cd4a8] transition-colors">
                      {feature.label}
                    </h4>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-[#1cd4a8]/10 text-[#1cd4a8] font-medium flex-shrink-0">
                      {feature.category}
                    </span>
                  </div>
                  <p className="text-xs text-gray-400 mt-1">{feature.description}</p>
                </div>
              </label>
            ))}
          </div>

          {/* Info Box */}
          <div className="mt-4 pt-4 border-t border-[#1f1f24] bg-[#1cd4a8]/5 border-[#1cd4a8]/20 rounded-lg p-3">
            <p className="text-xs text-gray-400">
              <span className="text-[#1cd4a8] font-semibold">Tip:</span> Select features that match your trading strategy. Read our blog for detailed explanations of each indicator.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}

export default FeatureSelector

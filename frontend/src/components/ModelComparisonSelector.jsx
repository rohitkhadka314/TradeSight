import React from 'react'
import { ChevronDown, BarChart3 } from 'lucide-react'

const ModelComparisonSelector = ({ compareBaseline, onToggleComparison, expanded, onExpandChange }) => {
  return (
    <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4">
      <button
        type="button"
        onClick={() => onExpandChange(!expanded)}
        className="w-full flex items-center justify-between hover:bg-[#0f0f14] p-2 rounded transition-colors"
      >
        <div className="flex items-center gap-3">
          <BarChart3 className="w-5 h-5 text-[#1cd4a8]" />
          <span className="font-semibold text-white">Model Comparison Options</span>
        </div>
        <ChevronDown
          className={`w-5 h-5 text-gray-400 transition-transform ${
            expanded ? 'rotate-180' : ''
          }`}
        />
      </button>

      {expanded && (
        <div className="mt-4 space-y-4 border-t border-[#1f1f24] pt-4">
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={compareBaseline}
              onChange={(e) => onToggleComparison(e.target.checked)}
              className="w-4 h-4 accent-[#1cd4a8] cursor-pointer"
            />
            <span className="text-gray-300">Compare with Baseline Models</span>
          </label>

          {compareBaseline && (
            <div className="pl-7 text-sm text-gray-400 bg-[#0f0f14] p-3 rounded border border-[#1f1f24]">
              <p>
                This will train and compare your forecast with baseline models (Exponential Smoothing,
                ARIMA) to evaluate model performance.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default ModelComparisonSelector

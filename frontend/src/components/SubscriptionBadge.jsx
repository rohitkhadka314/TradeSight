import React from 'react'
import { Crown, Zap, Lock } from 'lucide-react'

export default function SubscriptionBadge({ tier, onUpgradeClick }) {
  if (!tier) return null

  const tierConfig = {
    normal: {
      label: 'Free',
      bgGradient: 'from-slate-500 to-slate-600',
      icon: Lock,
    },
    pro: {
      label: 'Pro',
      bgGradient: 'from-blue-500 to-cyan-500',
      icon: Zap,
    },
    premium: {
      label: 'Premium',
      bgGradient: 'from-amber-400 to-orange-500',
      icon: Crown,
    },
  }

  const config = tierConfig[tier] || tierConfig.normal
  const Icon = config.icon

  return (
    <div className={`inline-flex items-center gap-2 bg-gradient-to-r from-[#0f0f12]/90 to-[#0f0f12]/50 border border-[#1f1f24] rounded-full px-4 py-2 backdrop-blur-sm hover:border-[#1cd4a8]/30 transition-all`}>
      <div className={`w-2 h-2 rounded-full bg-gradient-to-r ${config.bgGradient}`}></div>
      <div className="flex items-center gap-2">
        <Icon className="w-3.5 h-3.5 text-gray-400" />
        <span className={`text-sm font-semibold bg-gradient-to-r ${config.bgGradient} bg-clip-text text-transparent`}>
          {config.label} Plan
        </span>
      </div>
      {tier !== 'premium' && onUpgradeClick && (
        <button
          onClick={onUpgradeClick}
          className="ml-2 text-xs font-semibold text-[#1cd4a8] hover:text-[#15a67e] transition-colors"
        >
          Upgrade →
        </button>
      )}
    </div>
  )
}



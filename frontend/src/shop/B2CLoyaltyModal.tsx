interface B2CLoyaltyModalProps {
  onClose: () => void
}

export function B2CLoyaltyModal({ onClose }: B2CLoyaltyModalProps) {
  const tiers = [
    { name: 'Bronze Member', spend: '0 - $500', perks: '1 Point per $1 spent, Birthday surprise gift', badge: 'Bronze Tier' },
    { name: 'Silver VIP', spend: '$500 - $1,500', perks: '5% Automatic discount on all orders, Early access to drops', badge: 'Silver VIP' },
    { name: 'Gold VIP', spend: '$1,500 - $5,000', perks: '10% Automatic discount, Priority courier dispatch, Dedicated hotline', badge: 'Gold VIP' },
    { name: 'Platinum Elite', spend: '$5,000+', perks: '15% Off storewide, Free express courier delivery forever, VIP gifts', badge: 'Platinum Elite' },
  ]

  const bundles = [
    { title: 'Duo Bundle Savings', rule: 'Buy any 2 items', reward: '10% OFF entire cart' },
    { title: 'Trio Power Bundle', rule: 'Buy any 3 items', reward: '15% OFF entire cart' },
    { title: 'Family & Squad Pack', rule: 'Buy 5 or more items', reward: '20% OFF + Free Gift' },
  ]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-xl overflow-hidden rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 sm:p-7 text-slate-800 dark:text-slate-100 flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
              <svg className="w-5 h-5 text-amber-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2 4l3 12h14l3-12-6 7-4-7-4 7-6-7zm3 16h14" />
              </svg>
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">B2C Loyalty & VIP Rewards Engine</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Consumer retention, tier perks & bundle discounts</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            aria-label="Close"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto space-y-4 py-3 pr-1 text-xs">
          {/* VIP Tiers */}
          <div className="space-y-2">
            <span className="font-bold text-slate-700 dark:text-slate-300 block">Tiered Consumer VIP Club</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {tiers.map(t => (
                <div key={t.name} className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-xs text-slate-900 dark:text-white">{t.badge}</span>
                    <span className="text-[10px] text-slate-400 font-mono">{t.spend}</span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">{t.perks}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Bundle Consumer Savings */}
          <div className="space-y-2">
            <span className="font-bold text-slate-700 dark:text-slate-300 block">Automatic Consumer Bundle Savings</span>
            <div className="space-y-2">
              {bundles.map(b => (
                <div key={b.title} className="p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-slate-900 dark:text-white block text-xs">{b.title}</span>
                    <span className="text-[11px] text-slate-400">{b.rule}</span>
                  </div>
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                    {b.reward}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}

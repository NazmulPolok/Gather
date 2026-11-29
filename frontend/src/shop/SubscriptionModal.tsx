import { useState } from 'react'

interface SubscriptionModalProps {
  currentPlan?: 'starter' | 'growth' | 'pro'
  onSelectPlan: (plan: 'starter' | 'growth' | 'pro') => void
  onClose: () => void
}

export function SubscriptionModal({
  currentPlan = 'growth',
  onSelectPlan,
  onClose,
}: SubscriptionModalProps) {
  const [selected, setSelected] = useState<'starter' | 'growth' | 'pro'>(currentPlan)

  const plans = [
    {
      id: 'starter',
      name: 'Starter Store',
      price: '$0',
      period: 'free forever',
      desc: 'Ideal for new sellers launching their first catalog.',
      features: ['Up to 10 products', '2.0% transaction fee', '1 Staff account', 'Standard delivery integration', 'Gather sub-domain'],
      recommended: false,
    },
    {
      id: 'growth',
      name: 'Shopify Growth',
      price: '$29',
      period: 'per month',
      desc: 'Built for growing brands scaling multi-channel sales.',
      features: ['Unlimited products', '1.0% transaction fee', '5 Staff accounts', 'Custom domain support', 'Coupons & flash sales', 'App store extensions'],
      recommended: true,
    },
    {
      id: 'pro',
      name: 'Pro Enterprise',
      price: '$79',
      period: 'per month',
      desc: 'High volume e-commerce with advanced automation & APIs.',
      features: ['Unlimited products', '0.0% transaction fee', 'Unlimited staff accounts', 'Custom domain + SSL', 'Full Webhook & REST API access', 'Priority courier pickup & 24/7 account manager'],
      recommended: false,
    },
  ]

  function handleSave() {
    onSelectPlan(selected)
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-3xl overflow-hidden rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 sm:p-8 text-slate-800 dark:text-slate-100 flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
              <span className="text-lg">💎</span>
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Merchant SaaS Subscription & Billing</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Shopify-style multi-tier commerce plans and usage limits</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            ✕
          </button>
        </div>

        {/* Plans Grid */}
        <div className="flex-1 overflow-y-auto py-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          {plans.map(p => {
            const isSelected = selected === p.id
            return (
              <div
                key={p.id}
                onClick={() => setSelected(p.id as any)}
                className={`cursor-pointer rounded-2xl p-5 border flex flex-col justify-between transition relative ${
                  isSelected
                    ? 'border-blue-600 ring-2 ring-blue-600/30 bg-blue-50/30 dark:bg-blue-950/20'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                {p.recommended && (
                  <span className="absolute -top-3 right-4 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-blue-600 text-white shadow-xs">
                    Most Popular
                  </span>
                )}
                <div>
                  <h4 className="font-extrabold text-sm text-slate-900 dark:text-white">{p.name}</h4>
                  <div className="my-2">
                    <span className="text-2xl font-black text-slate-900 dark:text-white">{p.price}</span>
                    <span className="text-[11px] text-slate-400 ml-1">{p.period}</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-4 leading-relaxed">{p.desc}</p>
                  <ul className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-3">
                    {p.features.map((f, i) => (
                      <li key={i} className="flex items-center gap-1.5 text-[11px] text-slate-700 dark:text-slate-300">
                        <span className="text-emerald-500 font-bold">✓</span>
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-5">
                  <button
                    type="button"
                    className={`w-full py-2 rounded-xl font-bold transition text-xs ${
                      isSelected
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                    }`}
                  >
                    {isSelected ? 'Active Plan' : 'Select Plan'}
                  </button>
                </div>
              </div>
            )
          })}
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition shadow-xs"
          >
            Update Subscription
          </button>
        </div>
      </div>
    </div>
  )
}

import { useState } from 'react'

export interface CouponItem {
  id: string
  code: string
  discountType: 'percentage' | 'fixed'
  value: number
  minSpend: number
  isActive: boolean
}

interface MarketingModalProps {
  coupons: CouponItem[]
  onAddCoupon: (coupon: CouponItem) => void
  onToggleCoupon: (id: string) => void
  onDeleteCoupon: (id: string) => void
  onClose: () => void
}

export function MarketingModal({
  coupons,
  onAddCoupon,
  onToggleCoupon,
  onDeleteCoupon,
  onClose,
}: MarketingModalProps) {
  const [activeTab, setActiveTab] = useState<'coupons' | 'flash' | 'email'>('coupons')
  const [newCode, setNewCode] = useState('')
  const [discountType, setDiscountType] = useState<'percentage' | 'fixed'>('percentage')
  const [value, setValue] = useState(15)
  const [minSpend, setMinSpend] = useState(30)

  // Flash sale state
  const [flashSaleActive, setFlashSaleActive] = useState(true)
  const [flashSaleHours, setFlashSaleHours] = useState(24)

  // Email campaign state
  const [emailSubject, setEmailSubject] = useState('Flash Weekend Sale: Up to 25% Off Storewide!')
  const [emailStatus, setEmailStatus] = useState('')

  function handleCreateCoupon(e: React.FormEvent) {
    e.preventDefault()
    if (!newCode.trim()) return
    onAddCoupon({
      id: `coup_${Date.now()}`,
      code: newCode.trim().toUpperCase(),
      discountType,
      value: Number(value),
      minSpend: Number(minSpend),
      isActive: true,
    })
    setNewCode('')
  }

  function handleSendBroadcast() {
    setEmailStatus('Broadcasting campaign to 1,420 registered shoppers...')
    setTimeout(() => {
      setEmailStatus('Campaign delivered to 1,420 customer inboxes with 48.2% open rate!')
    }, 1200)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-xl overflow-hidden rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 sm:p-7 text-slate-800 dark:text-slate-100 flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z" />
              </svg>
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Marketing & Growth Automation</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Coupons, flash sales, email promotions</p>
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

        {/* Subtabs */}
        <div className="my-3 flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
          <button
            type="button"
            onClick={() => setActiveTab('coupons')}
            className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition ${
              activeTab === 'coupons' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            Discount Coupons
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('flash')}
            className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition ${
              activeTab === 'flash' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            Flash Sale
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('email')}
            className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition ${
              activeTab === 'email' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            Email Broadcast
          </button>
        </div>

        {/* Tab 1: Coupons */}
        {activeTab === 'coupons' && (
          <div className="flex-1 overflow-y-auto space-y-4 pr-1 py-1 text-xs">
            {/* Create form */}
            <form onSubmit={handleCreateCoupon} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-2.5">
              <span className="font-bold text-slate-800 dark:text-slate-200 block">Create Promotional Discount Code</span>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Coupon Code</label>
                  <input
                    type="text"
                    value={newCode}
                    onChange={e => setNewCode(e.target.value)}
                    placeholder="e.g. FLASH25"
                    required
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs uppercase font-mono font-bold text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Discount Type</label>
                  <select
                    value={discountType}
                    onChange={e => setDiscountType(e.target.value as any)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="percentage">Percentage Off (%)</option>
                    <option value="fixed">Fixed Dollar Off ($)</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    {discountType === 'percentage' ? 'Discount Rate (%)' : 'Discount Amount ($)'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={discountType === 'percentage' ? 100 : 1000}
                    value={value}
                    onChange={e => setValue(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Min. Purchase ($)</label>
                  <input
                    type="number"
                    min={0}
                    value={minSpend}
                    onChange={e => setMinSpend(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-xl transition shadow-xs"
              >
                + Activate Coupon Code
              </button>
            </form>

            {/* Existing Coupons List */}
            <div className="space-y-2">
              <span className="font-bold text-slate-700 dark:text-slate-300 block">Active Store Coupons ({coupons.length})</span>
              {coupons.map(c => (
                <div
                  key={c.id}
                  className="flex items-center justify-between p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:shadow-xs transition"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono font-extrabold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 rounded-lg text-xs">
                      {c.code}
                    </span>
                    <div>
                      <span className="font-bold text-slate-800 dark:text-slate-200 block text-xs">
                        {c.discountType === 'percentage' ? `${c.value}% OFF` : `$${c.value} OFF`}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {c.minSpend > 0 ? `Min. spend $${c.minSpend}` : 'No minimum spend required'}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onToggleCoupon(c.id)}
                      className={`px-2.5 py-1 rounded-xl text-[10px] font-bold transition ${
                        c.isActive ? 'bg-emerald-50 text-emerald-600 border border-emerald-200' : 'bg-slate-100 text-slate-400'
                      }`}
                    >
                      {c.isActive ? 'Active' : 'Paused'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteCoupon(c.id)}
                      className="p-1 text-slate-400 hover:text-rose-600 transition"
                      title="Delete coupon"
                      aria-label="Delete coupon"
                    >
                      <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="3 6 5 6 21 6" />
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                      </svg>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 2: Flash Sale */}
        {activeTab === 'flash' && (
          <div className="flex-1 overflow-y-auto space-y-4 pr-1 py-1 text-xs">
            <div className="p-4 rounded-2xl bg-amber-50/60 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-amber-900 dark:text-amber-200 inline-flex items-center gap-1.5">
                  <svg className="w-4 h-4 text-amber-500 inline-block" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                  </svg>
                  Live Flash Sale Countdown Banner
                </span>
                <input
                  type="checkbox"
                  checked={flashSaleActive}
                  onChange={e => setFlashSaleActive(e.target.checked)}
                  className="rounded text-amber-600"
                />
              </div>
              <p className="text-[11px] text-amber-800 dark:text-amber-300 leading-relaxed">
                Renders an urgent live countdown timer on your storefront header, driving higher conversion and basket sizes.
              </p>
              {flashSaleActive && (
                <div className="mt-2 flex items-center gap-2">
                  <span className="text-[11px] text-slate-500">Duration:</span>
                  <select
                    value={flashSaleHours}
                    onChange={e => setFlashSaleHours(Number(e.target.value))}
                    className="rounded-xl border border-amber-300 dark:border-amber-800 bg-white dark:bg-slate-900 px-3 py-1 text-xs text-slate-900 dark:text-white"
                  >
                    <option value={12}>12 Hours</option>
                    <option value={24}>24 Hours</option>
                    <option value={48}>48 Hours</option>
                    <option value={72}>72 Hours</option>
                  </select>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 3: Email Broadcast */}
        {activeTab === 'email' && (
          <div className="flex-1 overflow-y-auto space-y-3 pr-1 py-1 text-xs">
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-2.5">
              <span className="font-bold text-slate-800 dark:text-slate-200 block">Broadcast Email Promotion to Customers</span>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Subject Line</label>
                <input
                  type="text"
                  value={emailSubject}
                  onChange={e => setEmailSubject(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                />
              </div>
              <div className="text-[11px] text-slate-400">
                Target Audience: <strong>All Opted-in Store Customers (1,420 Shoppers)</strong>
              </div>
              <button
                type="button"
                onClick={handleSendBroadcast}
                className="w-full py-2 bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs rounded-xl transition shadow-xs flex items-center justify-center gap-1.5"
              >
                <svg className="w-4 h-4 inline-block" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="22" y1="2" x2="11" y2="13" />
                  <polygon points="22 2 15 22 11 13 2 9 22 2" />
                </svg>
                Send Campaign Now
              </button>
              {emailStatus && (
                <p className="text-center text-xs font-semibold text-emerald-600 dark:text-emerald-400 mt-2">
                  {emailStatus}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  )
}

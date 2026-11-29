import { useState } from 'react'

interface FinanceModalProps {
  netRevenue: number
  onClose: () => void
}

export function FinanceModal({ netRevenue, onClose }: FinanceModalProps) {
  const [balance, setBalance] = useState(netRevenue > 0 ? netRevenue : 1420.50)
  const [payoutMethod, setPayoutMethod] = useState<'bank' | 'bkash' | 'nagad'>('bank')
  const [accountNumber, setAccountNumber] = useState('110.100.829142')
  const [bankName, setBankName] = useState('BRAC Bank PLC')
  const [payoutStatus, setPayoutStatus] = useState<string | null>(null)
  const [payoutAmount, setPayoutAmount] = useState(balance > 100 ? 500 : balance)

  const transactions = [
    { id: 'TXN-9021', date: 'Today, 10:14 AM', type: 'Order Payment (ORD-E821)', amount: +129.99, fee: -2.60, net: +127.39 },
    { id: 'TXN-9019', date: 'Yesterday, 04:22 PM', type: 'Order Payment (ORD-A104)', amount: +89.50, fee: -1.79, net: +87.71 },
    { id: 'TXN-8994', date: '26 Nov, 02:10 PM', type: 'Bank Payout Transfer', amount: -450.00, fee: 0.00, net: -450.00 },
    { id: 'TXN-8982', date: '25 Nov, 11:30 AM', type: 'Order Payment (ORD-B772)', amount: +210.00, fee: -4.20, net: +205.80 },
  ]

  function handleRequestPayout(e: React.FormEvent) {
    e.preventDefault()
    if (payoutAmount <= 0 || payoutAmount > balance) {
      alert('Invalid payout amount.')
      return
    }
    setBalance(b => b - payoutAmount)
    setPayoutStatus(`Payout request of $${payoutAmount.toFixed(2)} submitted! Funds will arrive in ${bankName} within 24 hours.`)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl overflow-hidden rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 sm:p-7 text-slate-800 dark:text-slate-100 flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Finance, Settlements & Merchant Payouts</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Balance withdrawal, automated settlements & ledger</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto space-y-4 py-3 pr-1 text-xs">
          {/* Balance Cards */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-950/40 dark:to-teal-950/20 border border-emerald-200 dark:border-emerald-900">
              <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider block">
                Available for Payout
              </span>
              <strong className="text-2xl font-black text-emerald-700 dark:text-emerald-400 block mt-1">
                ${balance.toFixed(2)}
              </strong>
              <small className="text-emerald-600 dark:text-emerald-500 block text-[10px] mt-0.5">
                Ready for immediate transfer
              </small>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                Pending Settlement (Escrow)
              </span>
              <strong className="text-2xl font-black text-slate-700 dark:text-slate-300 block mt-1">
                $184.20
              </strong>
              <small className="text-slate-400 block text-[10px] mt-0.5">
                Clears upon delivery confirmation
              </small>
            </div>
          </div>

          {/* Request Payout Form */}
          <form onSubmit={handleRequestPayout} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-3">
            <span className="font-bold text-slate-800 dark:text-slate-200 block">Request Withdrawal Transfer</span>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Transfer Destination</label>
                <select
                  value={payoutMethod}
                  onChange={e => setPayoutMethod(e.target.value as any)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                >
                  <option value="bank">Bank Wire (ACH / BEFTN)</option>
                  <option value="bkash">bKash Merchant Wallet</option>
                  <option value="nagad">Nagad Merchant Wallet</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Withdraw Amount ($)</label>
                <input
                  type="number"
                  min={10}
                  max={balance}
                  value={payoutAmount}
                  onChange={e => setPayoutAmount(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-white font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Bank / Provider</label>
                <input
                  type="text"
                  value={bankName}
                  onChange={e => setBankName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Account Number</label>
                <input
                  type="text"
                  value={accountNumber}
                  onChange={e => setAccountNumber(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-white font-mono"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={balance < 10}
              className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs rounded-xl transition shadow-xs"
            >
              Confirm Payout Request (${payoutAmount.toFixed(2)})
            </button>

            {payoutStatus && (
              <p className="text-center font-bold text-emerald-600 dark:text-emerald-400 text-xs">
                {payoutStatus}
              </p>
            )}
          </form>

          {/* Transactions Ledger */}
          <div className="space-y-2">
            <span className="font-bold text-slate-700 dark:text-slate-300 block">Recent Settlement Ledger</span>
            <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800">
              {transactions.map(t => (
                <div key={t.id} className="p-3 flex items-center justify-between hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                  <div>
                    <span className="font-bold text-slate-800 dark:text-slate-200 block text-xs">{t.type}</span>
                    <span className="text-[10px] text-slate-400 font-mono">{t.id} · {t.date}</span>
                  </div>
                  <div className="text-right">
                    <span className={`font-mono font-bold text-xs ${t.net > 0 ? 'text-emerald-600' : 'text-slate-800 dark:text-slate-200'}`}>
                      {t.net > 0 ? `+${t.net.toFixed(2)}` : t.net.toFixed(2)}
                    </span>
                    {t.fee !== 0 && (
                      <span className="block text-[10px] text-slate-400">Fee: ${Math.abs(t.fee).toFixed(2)}</span>
                    )}
                  </div>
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

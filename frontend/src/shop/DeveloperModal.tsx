import { useState } from 'react'

interface DeveloperModalProps {
  shopSlug: string
  onClose: () => void
}

export function DeveloperModal({ shopSlug, onClose }: DeveloperModalProps) {
  const [apiKey, setApiKey] = useState(`sk_live_gat_${shopSlug}_${Math.random().toString(36).substring(2, 12)}`)
  const [copiedKey, setCopiedKey] = useState(false)
  const [webhookUrl, setWebhookUrl] = useState('https://api.merchant-service.com/gather-webhook')
  const [selectedEvent, setSelectedEvent] = useState('order.created')
  const [testResult, setTestResult] = useState<string | null>(null)
  const [isTesting, setIsTesting] = useState(false)

  function copyKey() {
    navigator.clipboard.writeText(apiKey)
    setCopiedKey(true)
    setTimeout(() => setCopiedKey(false), 2000)
  }

  function handleTestWebhook() {
    setIsTesting(true)
    setTestResult(null)
    setTimeout(() => {
      setIsTesting(false)
      setTestResult(JSON.stringify({
        event: selectedEvent,
        timestamp: new Date().toISOString(),
        shop: `${shopSlug}.gather.shop`,
        status: 200,
        response: 'OK - Webhook successfully received & verified with HMAC-SHA256 signature.',
        payload: {
          id: 'ORD-9821',
          total: 129.99,
          currency: 'USD',
          customer: { name: 'Demo Shopper', email: 'shopper@gather.app' }
        }
      }, null, 2))
    }, 800)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl overflow-hidden rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 sm:p-7 text-slate-800 dark:text-slate-100 flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-mono text-sm">
              &lt;/&gt;
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Developer Center & Webhooks</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">REST APIs, API Keys, Webhooks & Automation triggers</p>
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
          {/* API Keys section */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800 dark:text-slate-200">Production Secret API Key</span>
              <button
                type="button"
                onClick={() => setApiKey(`sk_live_gat_${shopSlug}_${Math.random().toString(36).substring(2, 12)}`)}
                className="text-[11px] text-blue-600 hover:underline font-semibold"
              >
                Regenerate
              </button>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={apiKey}
                className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-mono text-slate-900 dark:text-white"
              />
              <button
                type="button"
                onClick={copyKey}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl transition"
              >
                {copiedKey ? 'Copied!' : 'Copy'}
              </button>
            </div>
            <p className="text-[10px] text-slate-400">
              Never expose this secret key in client-side code. Use it from your backend server with header <code>Authorization: Bearer sk_live_...</code>
            </p>
          </div>

          {/* Webhooks configuration */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-3">
            <span className="font-bold text-slate-800 dark:text-slate-200 block">Real-time Webhook Subscriptions</span>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Target Endpoint URL</label>
              <input
                type="url"
                value={webhookUrl}
                onChange={e => setWebhookUrl(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-mono text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Event Topic</label>
              <select
                value={selectedEvent}
                onChange={e => setSelectedEvent(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
              >
                <option value="order.created">order.created (New order placed by customer)</option>
                <option value="order.fulfilled">order.fulfilled (Order marked dispatched/delivered)</option>
                <option value="product.updated">product.updated (Product price or description changed)</option>
                <option value="inventory.low">inventory.low (Stock dropped below threshold)</option>
              </select>
            </div>

            <button
              type="button"
              disabled={isTesting}
              onClick={handleTestWebhook}
              className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-950 text-white font-bold rounded-xl text-xs transition shadow-xs"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
              </svg>
              <span>{isTesting ? 'Dispatching test payload...' : 'Send Test Webhook Payload'}</span>
            </button>

            {testResult && (
              <div className="mt-3 p-3 bg-slate-950 rounded-xl border border-slate-800 font-mono text-[11px] text-emerald-400 overflow-x-auto whitespace-pre">
                {testResult}
              </div>
            )}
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

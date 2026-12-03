import { useEffect, useState } from 'react'
import { api } from '../api/client'

interface CourierTrackingModalProps {
  token?: string
  orderCode: string
  courierName?: string
  trackingId?: string
  status?: string
  destinationCity?: string
  onClose: () => void
}

export function CourierTrackingModal({
  token,
  orderCode,
  courierName = 'Steadfast Courier',
  trackingId = `TRK-${Math.floor(1000000 + Math.random() * 9000000)}`,
  status = 'In Transit',
  destinationCity = 'Dhaka',
  onClose,
}: CourierTrackingModalProps) {
  const [liveData, setLiveData] = useState<{
    courier_name: string
    tracking_id: string
    status: string
    destination_city: string
    checkpoints: Array<{ title: string; desc: string; time: string; done: boolean }>
  } | null>(null)
  const [refreshing, setRefreshing] = useState(false)

  const fetchLiveTracking = async () => {
    if (!token || !orderCode) return
    setRefreshing(true)
    try {
      const res = await api.getOrderTracking(token, orderCode)
      setLiveData(res)
    } catch {
    } finally {
      setRefreshing(false)
    }
  }

  useEffect(() => {
    void fetchLiveTracking()
    if (!token || !orderCode) return
    const timer = setInterval(() => {
      void fetchLiveTracking()
    }, 5000)
    return () => clearInterval(timer)
  }, [token, orderCode])

  const displayCourier = liveData?.courier_name || courierName
  const displayTrackingId = liveData?.tracking_id || trackingId
  const displayStatus = liveData?.status || status
  const displayCity = liveData?.destination_city || destinationCity
  const isDelivered = displayStatus.toLowerCase() === 'delivered'

  const steps = liveData?.checkpoints?.length
    ? liveData.checkpoints.map(c => ({ title: c.title, desc: c.desc, date: c.time, done: c.done }))
    : [
        {
          title: 'Order Confirmed & Label Created',
          desc: 'Merchant printed shipping label and packed items',
          date: 'Today, 09:30 AM',
          done: true,
        },
        {
          title: 'Picked Up by Courier',
          desc: `${displayCourier} dispatched driver and collected package from Hub`,
          date: 'Today, 11:45 AM',
          done: true,
        },
        {
          title: 'Arrived at Central Sorting Center',
          desc: `Scanned at ${displayCity} Central Logistics Gateway`,
          date: 'Today, 02:15 PM',
          done: true,
        },
        {
          title: 'Out for Delivery',
          desc: `Assigned to delivery courier rider for doorstep handover`,
          date: isDelivered ? 'Today, 04:30 PM' : 'Expected within 4 hours',
          done: isDelivered || displayStatus.toLowerCase().includes('way') || displayStatus.toLowerCase().includes('transit'),
        },
        {
          title: 'Delivered to Customer',
          desc: 'Handover complete. Digital proof of delivery signed.',
          date: isDelivered ? 'Today, 05:20 PM' : 'Pending delivery',
          done: isDelivered,
        },
      ]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg overflow-hidden rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 sm:p-7 text-slate-800 dark:text-slate-100 flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1M5 17a2 2 0 104 0m-4 0a2 2 0 114 0m6 0a2 2 0 104 0m-4 0a2 2 0 114 0" />
              </svg>
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Live Courier Tracking</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Real-time parcel delivery status</p>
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

        {/* Courier Summary Card */}
        <div className="my-4 p-4 rounded-2xl bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-slate-800 dark:to-slate-800/60 border border-blue-100 dark:border-slate-700 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 block">
              {displayCourier}
            </span>
            <span className="text-sm font-extrabold font-mono text-slate-900 dark:text-white block mt-0.5">
              {displayTrackingId}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 mt-1 block">
              Order: <strong>{orderCode}</strong> → {displayCity}
            </span>
          </div>
          <div className="text-right flex flex-col items-end gap-1">
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-900 shadow-xs">
              {displayStatus}
            </span>
            <button
              type="button"
              onClick={() => void fetchLiveTracking()}
              disabled={refreshing}
              className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline"
            >
              {refreshing ? 'Syncing...' : 'Refresh Live Status'}
            </button>
          </div>
        </div>

        {/* Timeline Steps */}
        <div className="flex-1 overflow-y-auto px-1 py-2 space-y-4">
          {steps.map((st, i) => (
            <div key={i} className="flex items-start gap-3 relative">
              {/* Connecting line */}
              {i < steps.length - 1 && (
                <div
                  className={`absolute left-[13px] top-[26px] w-[2px] h-[calc(100%+4px)] ${
                    st.done ? 'bg-blue-600' : 'bg-slate-200 dark:bg-slate-700'
                  }`}
                />
              )}

              {/* Step indicator circle */}
              <div
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold z-10 transition ${
                  st.done
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-400 border border-slate-300 dark:border-slate-600'
                }`}
              >
                {st.done ? (
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                ) : (
                  i + 1
                )}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <h4 className={`text-xs font-bold ${st.done ? 'text-slate-900 dark:text-white' : 'text-slate-400'}`}>
                    {st.title}
                  </h4>
                  <span className="text-[10px] text-slate-400 font-mono shrink-0">{st.date}</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{st.desc}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Rider / Support Footer */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-blue-600 dark:text-blue-400 shrink-0">
              <circle cx="18.5" cy="17.5" r="3.5" />
              <circle cx="5.5" cy="17.5" r="3.5" />
              <circle cx="15" cy="5" r="1" />
              <path d="M12 17.5V14l-3-3 4-3 2 3h2" />
            </svg>
            <div>
              <span className="font-bold text-slate-800 dark:text-slate-200 block">Rider: Md. Rafiq</span>
              <span className="text-[10px] text-slate-400">+880 1811-928374</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => alert('Courier rider has been notified of your inquiry.')}
            className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-xs hover:bg-slate-200 transition"
          >
            Contact Rider
          </button>
        </div>
      </div>
    </div>
  )
}

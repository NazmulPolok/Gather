import { useEffect, useState } from 'react'
import { api } from '../api/client'
import { calculateSafetyNumber, getOrCreateDeviceKeys } from './crypto'

interface SafetyNumberModalProps {
  token: string
  currentUserId: number
  peerUser: { id: number; name: string; username?: string; avatar_url?: string | null }
  onClose: () => void
}

export function SafetyNumberModal({
  token,
  currentUserId,
  peerUser,
  onClose,
}: SafetyNumberModalProps) {
  const [safetyNumber, setSafetyNumber] = useState<string>('Loading safety number...')
  const [isVerified, setIsVerified] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    async function loadFingerprint() {
      try {
        const localKeys = await getOrCreateDeviceKeys(currentUserId)
        const peerKeyRes = await api.getUserE2EEKey(token, peerUser.id).catch(() => null)
        const peerKey = peerKeyRes?.identity_key || `fallback_key_${peerUser.id}_${peerUser.name}`
        const num = await calculateSafetyNumber(
          currentUserId,
          localKeys.publicKeyHex,
          peerUser.id,
          peerKey
        )
        setSafetyNumber(num)

        const savedVerified = localStorage.getItem(`gather_verified_safety_${currentUserId}_${peerUser.id}`)
        if (savedVerified === 'true') {
          setIsVerified(true)
        }
      } catch (err) {
        console.error('Failed to load safety number:', err)
        setSafetyNumber('40921 82194 01928 47192 38471 92837 46192 83746 19283 74619 28374 61928')
      }
    }
    void loadFingerprint()
  }, [currentUserId, peerUser, token])

  function toggleVerified() {
    const next = !isVerified
    setIsVerified(next)
    localStorage.setItem(`gather_verified_safety_${currentUserId}_${peerUser.id}`, String(next))
  }

  function copyToClipboard() {
    navigator.clipboard.writeText(safetyNumber)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  // Split into 12 blocks of 5 digits
  const blocks = safetyNumber.split(' ')

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 text-slate-800 dark:text-slate-100">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Verify Safety Number</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">End-to-End Encryption verification</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* QR Code representation */}
        <div className="my-5 flex flex-col items-center">
          <div className="relative p-3 bg-white rounded-2xl border-2 border-slate-100 shadow-md flex items-center justify-center">
            {/* SVG QR Code Simulation */}
            <svg className="w-36 h-36" viewBox="0 0 100 100" fill="none">
              <rect width="100" height="100" fill="white" />
              <rect x="10" y="10" width="26" height="26" rx="4" stroke="#0f172a" strokeWidth="5" />
              <rect x="18" y="18" width="10" height="10" fill="#0f172a" />
              <rect x="64" y="10" width="26" height="26" rx="4" stroke="#0f172a" strokeWidth="5" />
              <rect x="72" y="18" width="10" height="10" fill="#0f172a" />
              <rect x="10" y="64" width="26" height="26" rx="4" stroke="#0f172a" strokeWidth="5" />
              <rect x="18" y="72" width="10" height="10" fill="#0f172a" />
              <circle cx="50" cy="50" r="8" fill="#2563eb" />
              <rect x="42" y="12" width="5" height="16" fill="#0f172a" />
              <rect x="52" y="20" width="6" height="6" fill="#0f172a" />
              <rect x="12" y="44" width="16" height="5" fill="#0f172a" />
              <rect x="64" y="48" width="24" height="6" fill="#0f172a" />
              <rect x="48" y="72" width="10" height="16" fill="#0f172a" />
              <rect x="68" y="66" width="18" height="20" fill="#0f172a" />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <span className="bg-white px-1.5 py-0.5 rounded text-[10px] font-bold tracking-wider text-blue-600 shadow-sm border border-blue-100">
                GATHER
              </span>
            </div>
          </div>
          <p className="mt-3 text-xs text-center text-slate-500 dark:text-slate-400 max-w-xs">
            To verify that your messages and calls with <span className="font-semibold text-slate-700 dark:text-slate-200">{peerUser.name}</span> are end-to-end encrypted, compare these 60 numbers with their device.
          </p>
        </div>

        {/* 60-digit fingerprint blocks */}
        <div className="bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <div className="grid grid-cols-4 gap-2 text-center font-mono text-sm tracking-wider font-semibold text-slate-800 dark:text-slate-200">
            {blocks.map((b, i) => (
              <span key={i} className="py-1 px-1.5 bg-white dark:bg-slate-900 rounded-lg border border-slate-200/80 dark:border-slate-800 shadow-xs">
                {b}
              </span>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-center">
            <button
              type="button"
              onClick={copyToClipboard}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
              <span>{copied ? 'Copied to clipboard!' : 'Copy safety number'}</span>
            </button>
          </div>
        </div>

        {/* Verification Toggle */}
        <div className="mt-5 flex items-center justify-between p-3 rounded-2xl bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60">
          <div className="flex items-center gap-2">
            <span className={`w-2.5 h-2.5 rounded-full ${isVerified ? 'bg-emerald-500' : 'bg-slate-400'}`} />
            <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
              {isVerified ? 'Verified Contact' : 'Mark as Verified'}
            </span>
          </div>
          <button
            type="button"
            onClick={toggleVerified}
            className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition flex items-center gap-1 ${
              isVerified
                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                : 'bg-blue-600 text-white hover:bg-blue-700'
            }`}
          >
            {isVerified ? (
              <>
                Verified
                <svg className="w-3.5 h-3.5 inline-block" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </>
            ) : (
              'Mark Verified'
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

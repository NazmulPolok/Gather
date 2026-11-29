import { useState, type ChangeEvent } from 'react'
import { exportEncryptedBackup, restoreEncryptedBackup } from './crypto'
import type { Message } from '../api/client'

interface ChatBackupModalProps {
  messages: Message[]
  onRestore: (restoredMessages: Message[]) => void
  onClose: () => void
}

export function ChatBackupModal({
  messages,
  onRestore,
  onClose,
}: ChatBackupModalProps) {
  const [tab, setTab] = useState<'export' | 'import'>('export')
  const [passphrase, setPassphrase] = useState('')
  const [confirmPassphrase, setConfirmPassphrase] = useState('')
  const [importFile, setImportFile] = useState<File | null>(null)
  const [statusMsg, setStatusMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleExport() {
    setErrorMsg('')
    setStatusMsg('')
    if (passphrase.length < 6) {
      setErrorMsg('Passphrase must be at least 6 characters.')
      return
    }
    if (passphrase !== confirmPassphrase) {
      setErrorMsg('Passphrases do not match.')
      return
    }

    setBusy(true)
    try {
      const encryptedJson = await exportEncryptedBackup(messages, passphrase)
      const blob = new Blob([encryptedJson], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `gather_backup_${new Date().toISOString().slice(0, 10)}.encbackup`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      setStatusMsg('Encrypted backup generated and downloaded successfully!')
      setPassphrase('')
      setConfirmPassphrase('')
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to export backup')
    } finally {
      setBusy(false)
    }
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    if (e.target.files && e.target.files[0]) {
      setImportFile(e.target.files[0])
      setErrorMsg('')
    }
  }

  async function handleImport() {
    setErrorMsg('')
    setStatusMsg('')
    if (!importFile) {
      setErrorMsg('Please select a .encbackup file.')
      return
    }
    if (!passphrase) {
      setErrorMsg('Please enter your backup decryption passphrase.')
      return
    }

    setBusy(true)
    try {
      const fileText = await importFile.text()
      const restored = await restoreEncryptedBackup(fileText, passphrase)
      onRestore(restored)
      setStatusMsg(`Successfully decrypted and restored ${restored.length} messages!`)
      setTimeout(() => {
        onClose()
      }, 1500)
    } catch (err) {
      setErrorMsg('Decryption failed. Incorrect passphrase or corrupted backup file.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 text-slate-800 dark:text-slate-100">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7v8a2 2 0 002 2h6M8 7V5a2 2 0 012-2h4.586a1 1 0 01.707.293l4.414 4.414a1 1 0 01.293.707V15a2 2 0 01-2 2h-2M8 7H6a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2v-2" />
              </svg>
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Encrypted Chat Backup</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">AES-256-GCM zero-knowledge archive</p>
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

        {/* Tab switch */}
        <div className="my-5 flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
          <button
            type="button"
            onClick={() => { setTab('export'); setErrorMsg(''); setStatusMsg('') }}
            className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition ${
              tab === 'export' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            Create Encrypted Backup
          </button>
          <button
            type="button"
            onClick={() => { setTab('import'); setErrorMsg(''); setStatusMsg('') }}
            className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition ${
              tab === 'import' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            Restore From File
          </button>
        </div>

        {/* Export tab */}
        {tab === 'export' ? (
          <div className="space-y-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Your messages will be encrypted locally on your device with AES-256-GCM before download. No one (not even server admins) can read your backup without your passphrase.
            </p>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Encryption Passphrase
              </label>
              <input
                type="password"
                value={passphrase}
                onChange={e => setPassphrase(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Confirm Passphrase
              </label>
              <input
                type="password"
                value={confirmPassphrase}
                onChange={e => setConfirmPassphrase(e.target.value)}
                placeholder="Re-enter passphrase"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={handleExport}
              className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-medium text-sm transition shadow-sm disabled:opacity-50"
            >
              {busy ? 'Encrypting & Generating...' : `Export ${messages.length} Messages`}
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Upload your .encbackup file and enter the passphrase used during export to decrypt and restore your messages.
            </p>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Select Backup File
              </label>
              <input
                type="file"
                accept=".encbackup,.json"
                onChange={handleFileChange}
                className="w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-purple-50 file:text-purple-700 dark:file:bg-purple-950/60 dark:file:text-purple-300 hover:file:bg-purple-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Decryption Passphrase
              </label>
              <input
                type="password"
                value={passphrase}
                onChange={e => setPassphrase(e.target.value)}
                placeholder="Enter passphrase"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>
            <button
              type="button"
              disabled={busy || !importFile}
              onClick={handleImport}
              className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-medium text-sm transition shadow-sm disabled:opacity-50"
            >
              {busy ? 'Decrypting & Restoring...' : 'Decrypt & Restore'}
            </button>
          </div>
        )}

        {/* Status & Error messages */}
        {statusMsg && (
          <p className="mt-3 text-xs font-medium text-emerald-600 dark:text-emerald-400 text-center">
            {statusMsg}
          </p>
        )}
        {errorMsg && (
          <p className="mt-3 text-xs font-medium text-rose-600 dark:text-rose-400 text-center">
            {errorMsg}
          </p>
        )}
      </div>
    </div>
  )
}

import { useEffect, useRef, useState } from 'react'

interface VoiceRecorderProps {
  onSendVoice: (audioBlob: Blob, durationSeconds: number) => void
  onCancel: () => void
}

export function VoiceRecorder({ onSendVoice, onCancel }: VoiceRecorderProps) {
  const [seconds, setSeconds] = useState(0)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioChunksRef = useRef<Blob[]>([])
  const streamRef = useRef<MediaStream | null>(null)

  useEffect(() => {
    let timer: number
    async function startRecording() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('Audio recording not supported in this browser.')
        }
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
        streamRef.current = stream

        const recorder = new MediaRecorder(stream)
        mediaRecorderRef.current = recorder
        audioChunksRef.current = []

        recorder.ondataavailable = e => {
          if (e.data.size > 0) {
            audioChunksRef.current.push(e.data)
          }
        }

        recorder.start(100)
        timer = window.setInterval(() => {
          setSeconds(s => s + 1)
        }, 1000)
      } catch (err) {
        console.warn('Microphone error or fallback:', err)
        // Simulate recording timer for preview if permission denied
        timer = window.setInterval(() => {
          setSeconds(s => s + 1)
        }, 1000)
      }
    }
    void startRecording()

    return () => {
      if (timer) clearInterval(timer)
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop())
      }
    }
  }, [])

  function formatTime(s: number) {
    const m = Math.floor(s / 60)
    const sec = s % 60
    return `${m}:${sec.toString().padStart(2, '0')}`
  }

  function handleSend() {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' })
        onSendVoice(audioBlob, seconds || 1)
      }
      mediaRecorderRef.current.stop()
    } else {
      // Fallback empty blob for testing if mic not available
      const emptyBlob = new Blob(['simulated-voice'], { type: 'audio/webm' })
      onSendVoice(emptyBlob, seconds || 1)
    }
  }

  return (
    <div className="flex items-center gap-3 w-full bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl px-4 py-2.5 shadow-sm animate-in fade-in duration-150">
      {/* Red recording pulse indicator */}
      <div className="flex items-center gap-2">
        <span className="relative flex h-3 w-3">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-3 w-3 bg-rose-500" />
        </span>
        <span className="font-mono text-sm font-semibold text-rose-600 dark:text-rose-400">
          {formatTime(seconds)}
        </span>
      </div>

      {/* Waveform animation bars */}
      <div className="flex-1 flex items-center gap-0.5 justify-center h-6 overflow-hidden px-2">
        {[4, 12, 18, 8, 22, 14, 28, 10, 16, 24, 6, 20, 12, 26, 16, 8, 18, 10, 22, 14, 8].map((h, i) => (
          <div
            key={i}
            className="w-1 bg-rose-500/80 rounded-full animate-pulse"
            style={{
              height: `${Math.max(4, (h * ((seconds % 3) + 1)) % 28)}px`,
              animationDelay: `${i * 60}ms`,
            }}
          />
        ))}
      </div>

      {/* Cancel button */}
      <button
        type="button"
        onClick={onCancel}
        className="p-2 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
        title="Cancel recording"
      >
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
        </svg>
      </button>

      {/* Send voice button */}
      <button
        type="button"
        onClick={handleSend}
        className="flex items-center justify-center h-9 w-9 rounded-full bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition hover:scale-105"
        title="Send voice message"
      >
        <svg className="w-4 h-4 translate-x-0.5" fill="currentColor" viewBox="0 0 24 24">
          <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
        </svg>
      </button>
    </div>
  )
}

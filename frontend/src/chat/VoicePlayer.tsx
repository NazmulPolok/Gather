import { useEffect, useRef, useState } from 'react'

interface VoicePlayerProps {
  voiceUrl?: string | null
  durationSeconds?: number | null
  isMyMessage?: boolean
}

export function VoicePlayer({
  voiceUrl,
  durationSeconds = 5,
  isMyMessage = false,
}: VoicePlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [playbackSpeed, setPlaybackSpeed] = useState<1 | 1.5 | 2>(1)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  const effectiveDuration = durationSeconds || 5

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return

    const handleTimeUpdate = () => {
      setCurrentTime(audio.currentTime)
    }
    const handleEnded = () => {
      setIsPlaying(false)
      setCurrentTime(0)
    }

    audio.addEventListener('timeupdate', handleTimeUpdate)
    audio.addEventListener('ended', handleEnded)

    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate)
      audio.removeEventListener('ended', handleEnded)
    }
  }, [])

  function togglePlay() {
    if (!audioRef.current && !voiceUrl) {
      // Simulate playback if no audio file attached
      setIsPlaying(p => !p)
      return
    }

    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause()
        setIsPlaying(false)
      } else {
        audioRef.current.playbackRate = playbackSpeed
        audioRef.current.play().then(() => {
          setIsPlaying(true)
        }).catch(err => {
          console.warn('Playback error or simulated:', err)
          setIsPlaying(true)
        })
      }
    }
  }

  function cycleSpeed() {
    const nextSpeed: 1 | 1.5 | 2 = playbackSpeed === 1 ? 1.5 : playbackSpeed === 1.5 ? 2 : 1
    setPlaybackSpeed(nextSpeed)
    if (audioRef.current) {
      audioRef.current.playbackRate = nextSpeed
    }
  }

  function formatTime(s: number) {
    const m = Math.floor(s / 60)
    const sec = Math.floor(s % 60)
    return `${m}:${sec.toString().padStart(2, '0')}`
  }

  const progress = effectiveDuration > 0 ? (currentTime / effectiveDuration) * 100 : 0

  return (
    <div className={`flex items-center gap-3 py-1.5 px-3 rounded-2xl min-w-[220px] max-w-xs ${
      isMyMessage
        ? 'bg-blue-700/60 text-white'
        : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
    }`}>
      {voiceUrl && (
        <audio ref={audioRef} src={voiceUrl} preload="metadata" />
      )}

      {/* Play / Pause button */}
      <button
        type="button"
        onClick={togglePlay}
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition shadow-xs ${
          isMyMessage
            ? 'bg-white text-blue-600 hover:bg-blue-50'
            : 'bg-blue-600 text-white hover:bg-blue-700'
        }`}
      >
        {isPlaying ? (
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
            <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
          </svg>
        ) : (
          <svg className="w-4 h-4 translate-x-0.5" fill="currentColor" viewBox="0 0 24 24">
            <path d="M8 5v14l11-7z" />
          </svg>
        )}
      </button>

      {/* Waveform + Duration */}
      <div className="flex-1 flex flex-col justify-center">
        {/* Waveform graphic */}
        <div className="flex items-center gap-0.5 h-5">
          {[6, 12, 18, 9, 22, 14, 20, 10, 16, 24, 7, 19, 11, 23, 15, 8, 17, 12].map((h, i) => {
            const barProgress = (i / 18) * 100
            const isPlayed = barProgress <= progress
            return (
              <div
                key={i}
                className={`w-1 rounded-full transition-colors ${
                  isPlayed
                    ? isMyMessage ? 'bg-white' : 'bg-blue-600'
                    : isMyMessage ? 'bg-blue-400/50' : 'bg-slate-300 dark:bg-slate-600'
                }`}
                style={{ height: `${h}px` }}
              />
            )
          })}
        </div>

        <div className="flex justify-between items-center mt-1 text-[10px] opacity-80 font-mono">
          <span>{formatTime(currentTime > 0 ? currentTime : effectiveDuration)}</span>
          <span>{formatTime(effectiveDuration)}</span>
        </div>
      </div>

      {/* Playback speed toggle */}
      <button
        type="button"
        onClick={cycleSpeed}
        className={`px-1.5 py-0.5 text-[11px] font-bold rounded-lg transition ${
          isMyMessage
            ? 'bg-blue-600/70 hover:bg-blue-600 text-white'
            : 'bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-300'
        }`}
        title="Toggle playback speed"
      >
        {playbackSpeed}x
      </button>
    </div>
  )
}

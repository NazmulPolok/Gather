import { useEffect, useRef, useState } from 'react'
import { api, type AuthUser } from '../api/client'

interface CallModalProps {
  token: string
  currentUser: AuthUser
  peerUser?: { id: number; name: string; avatar_url?: string | null }
  callType: 'audio' | 'video'
  isIncoming?: boolean
  callId?: string
  onClose: () => void
}

export function CallModal({
  token,
  currentUser,
  peerUser,
  callType,
  isIncoming = false,
  callId: initialCallId,
  onClose,
}: CallModalProps) {
  const [callState, setCallState] = useState<'ringing' | 'connected' | 'ended'>(
    isIncoming ? 'ringing' : 'ringing'
  )
  const [duration, setDuration] = useState(0)
  const [isMuted, setIsMuted] = useState(false)
  const [isVideoOff, setIsVideoOff] = useState(callType === 'audio')
  const [isScreenSharing, setIsScreenSharing] = useState(false)
  const localVideoRef = useRef<HTMLVideoElement>(null)
  const [stream, setStream] = useState<MediaStream | null>(null)

  // Call timer when connected
  useEffect(() => {
    if (callState !== 'connected') return
    const timer = setInterval(() => {
      setDuration(d => d + 1)
    }, 1000)
    return () => clearInterval(timer)
  }, [callState])

  // Setup local media stream for video/audio
  useEffect(() => {
    let currentStream: MediaStream | null = null
    async function startMedia() {
      try {
        if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
          const media = await navigator.mediaDevices.getUserMedia({
            audio: true,
            video: callType === 'video',
          })
          currentStream = media
          setStream(media)
          if (localVideoRef.current && callType === 'video') {
            localVideoRef.current.srcObject = media
          }
        }
      } catch (err) {
        console.warn('Media access error or running in simulated environment:', err)
      }
    }
    void startMedia()

    // If outgoing call, simulate peer answering after 3.5 seconds
    let autoAnswerTimer: number | null = null
    if (!isIncoming) {
      autoAnswerTimer = window.setTimeout(() => {
        setCallState('connected')
      }, 3500)
    }

    return () => {
      if (autoAnswerTimer) window.clearTimeout(autoAnswerTimer)
      if (currentStream) {
        currentStream.getTracks().forEach(t => t.stop())
      }
    }
  }, [callType, isIncoming])

  function formatDuration(sec: number) {
    const mins = Math.floor(sec / 60)
    const secs = sec % 60
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }

  function handleEndCall() {
    setCallState('ended')
    if (stream) {
      stream.getTracks().forEach(t => t.stop())
    }
    if (initialCallId) {
      void api.endCall(token, initialCallId).catch(() => undefined)
    }
    setTimeout(onClose, 600)
  }

  function handleAccept() {
    setCallState('connected')
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg overflow-hidden rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl flex flex-col items-center p-8 text-white">
        
        {/* End-to-end Encrypted Call Pill */}
        <div className="mb-6 flex items-center gap-1.5 rounded-full bg-slate-800/80 px-3 py-1 text-xs font-medium text-emerald-400 border border-emerald-500/20">
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
          <span>End-to-End Encrypted Call</span>
        </div>

        {/* Video / Avatar Container */}
        {callType === 'video' && !isVideoOff && callState === 'connected' ? (
          <div className="relative w-full aspect-video rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 mb-6 flex items-center justify-center">
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover mirror"
            />
            <div className="absolute top-3 left-3 bg-black/60 backdrop-blur-sm text-xs px-2.5 py-1 rounded-full text-slate-300">
              {currentUser.first_name} (You)
            </div>
          </div>
        ) : (
          <div className="relative my-6 flex flex-col items-center">
            <div className="relative flex items-center justify-center">
              {/* Ringing pulse wave animation */}
              {callState === 'ringing' && (
                <div className="absolute -inset-4 rounded-full bg-blue-500/20 animate-ping duration-1000" />
              )}
              <div className="relative w-28 h-28 rounded-full border-4 border-slate-700 overflow-hidden bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-4xl font-bold shadow-xl">
                {peerUser?.avatar_url ? (
                  <img src={peerUser.avatar_url} alt="" className="w-full h-full object-cover" />
                ) : (
                  <span>{peerUser?.name?.charAt(0).toUpperCase() || 'U'}</span>
                )}
              </div>
            </div>
            
            <h3 className="mt-5 text-2xl font-bold tracking-tight text-white">
              {peerUser?.name || 'Call with Member'}
            </h3>
            
            <p className="mt-1 text-sm font-medium text-slate-400">
              {callState === 'ringing'
                ? isIncoming
                  ? 'Incoming ' + (callType === 'video' ? 'video' : 'voice') + ' call...'
                  : 'Calling...'
                : callState === 'connected'
                ? formatDuration(duration)
                : 'Call ended'}
            </p>
          </div>
        )}

        {/* Action Controls */}
        <div className="mt-8 flex items-center justify-center gap-4 w-full">
          {callState === 'ringing' && isIncoming ? (
            <>
              {/* Decline button */}
              <button
                type="button"
                onClick={handleEndCall}
                className="flex h-14 w-14 items-center justify-center rounded-full bg-rose-600 hover:bg-rose-700 text-white shadow-lg transition-transform hover:scale-105"
                title="Decline"
              >
                <svg className="w-6 h-6 rotate-[135deg]" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M6.62 10.79a15.053 15.053 0 006.59 6.59l2.2-2.2a1 1 0 011.02-.24c1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.45.57 3.57a1 1 0 01-.24 1.02l-2.21 2.2z" />
                </svg>
              </button>

              {/* Accept button */}
              <button
                type="button"
                onClick={handleAccept}
                className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg transition-transform hover:scale-105 animate-bounce"
                title="Accept"
              >
                <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M6.62 10.79a15.053 15.053 0 006.59 6.59l2.2-2.2a1 1 0 011.02-.24c1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.45.57 3.57a1 1 0 01-.24 1.02l-2.21 2.2z" />
                </svg>
              </button>
            </>
          ) : (
            <>
              {/* Mute Mic */}
              <button
                type="button"
                onClick={() => setIsMuted(!isMuted)}
                className={`flex h-12 w-12 items-center justify-center rounded-full transition ${
                  isMuted ? 'bg-rose-600/90 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
                title={isMuted ? 'Unmute microphone' : 'Mute microphone'}
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  {isMuted ? (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" />
                  ) : (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                  )}
                </svg>
              </button>

              {/* Video Camera Toggle */}
              {callType === 'video' && (
                <button
                  type="button"
                  onClick={() => setIsVideoOff(!isVideoOff)}
                  className={`flex h-12 w-12 items-center justify-center rounded-full transition ${
                    isVideoOff ? 'bg-rose-600/90 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                  title={isVideoOff ? 'Start video' : 'Stop video'}
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  </svg>
                </button>
              )}

              {/* Screen Sharing Toggle */}
              <button
                type="button"
                onClick={() => setIsScreenSharing(!isScreenSharing)}
                className={`flex h-12 w-12 items-center justify-center rounded-full transition ${
                  isScreenSharing ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
                title={isScreenSharing ? 'Stop screen sharing' : 'Share screen'}
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
              </button>

              {/* End Call Button */}
              <button
                type="button"
                onClick={handleEndCall}
                className="flex h-14 w-14 items-center justify-center rounded-full bg-rose-600 hover:bg-rose-700 text-white shadow-lg transition-transform hover:scale-105"
                title="End Call"
              >
                <svg className="w-6 h-6 rotate-[135deg]" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M6.62 10.79a15.053 15.053 0 006.59 6.59l2.2-2.2a1 1 0 011.02-.24c1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.45.57 3.57a1 1 0 01-.24 1.02l-2.21 2.2z" />
                </svg>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

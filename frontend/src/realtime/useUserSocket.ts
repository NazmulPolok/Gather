import { useEffect, useRef, useState } from 'react'
import { getWebSocketUrl } from '../api/client'

export interface UserSocketEvent {
  type: string
  notification_type?: string
  group_id?: number | null
}

/**
 * One account-wide WebSocket (/api/ws). Reconnects with backoff and sends a
 * ping every 25s so proxies do not drop an idle connection. Callers keep their
 * own slow polling as a fallback and use `connected` to decide how often.
 */
export function useUserSocket(token: string | null, onEvent: (event: UserSocketEvent) => void): boolean {
  const [connected, setConnected] = useState(false)
  const handlerRef = useRef(onEvent)
  handlerRef.current = onEvent

  useEffect(() => {
    if (!token) {
      setConnected(false)
      return
    }
    let ws: WebSocket | null = null
    let closedByUs = false
    let retry = 0
    let reconnectTimer: number | undefined
    let pingTimer: number | undefined

    const connect = () => {
      ws = new WebSocket(getWebSocketUrl('/api/ws', token))
      ws.onopen = () => {
        retry = 0
        setConnected(true)
        pingTimer = window.setInterval(() => {
          if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'ping' }))
        }, 25000)
      }
      ws.onmessage = message => {
        try {
          const data = JSON.parse(message.data) as UserSocketEvent
          if (data.type !== 'hello' && data.type !== 'pong') handlerRef.current(data)
        } catch {
          // ignore malformed frames
        }
      }
      ws.onclose = () => {
        setConnected(false)
        window.clearInterval(pingTimer)
        if (closedByUs) return
        const delay = Math.min(30000, 1000 * 2 ** retry++)
        reconnectTimer = window.setTimeout(connect, delay)
      }
      ws.onerror = () => ws?.close()
    }

    connect()
    return () => {
      closedByUs = true
      window.clearTimeout(reconnectTimer)
      window.clearInterval(pingTimer)
      ws?.close()
    }
  }, [token])

  return connected
}

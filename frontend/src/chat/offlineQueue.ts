/**
 * Offline Message Queue & Delivery ACK Manager
 * Handles offline persistence, idempotency (client_msg_id), ACK reconciliation, and retry pipeline.
 */

export interface QueuedMessage {
  client_msg_id: string
  group_id: number
  body?: string
  message_type: 'text' | 'image' | 'voice' | 'file' | 'location'
  is_anonymous?: boolean
  reply_to_id?: number | null
  disappearing_at?: string | null
  is_e2ee?: boolean
  e2ee_ciphertext?: string | null
  e2ee_iv?: string | null
  file_url?: string | null
  file_name?: string | null
  file_size?: number | null
  file_type?: string | null
  voice_duration?: number | null
  location_lat?: number | null
  location_lng?: number | null
  location_name?: string | null
  timestamp: number
  status: 'queued' | 'sending' | 'sent' | 'delivered' | 'read' | 'failed'
  retryCount: number
  error?: string
}

const QUEUE_STORAGE_KEY_PREFIX = 'gather_offline_queue_'

export class OfflineQueueManager {
  private userId: number
  private queue: QueuedMessage[] = []
  private listeners: ((queue: QueuedMessage[]) => void)[] = []
  private isProcessing = false

  constructor(userId: number) {
    this.userId = userId
    this.loadFromStorage()
  }

  private getStorageKey(): string {
    return `${QUEUE_STORAGE_KEY_PREFIX}${this.userId}`
  }

  private loadFromStorage() {
    try {
      const data = localStorage.getItem(this.getStorageKey())
      if (data) {
        this.queue = JSON.parse(data)
      }
    } catch (e) {
      console.warn('Failed to load offline queue:', e)
      this.queue = []
    }
  }

  private saveToStorage() {
    try {
      localStorage.setItem(this.getStorageKey(), JSON.stringify(this.queue))
      this.notifyListeners()
    } catch (e) {
      console.warn('Failed to persist offline queue:', e)
    }
  }

  public subscribe(listener: (queue: QueuedMessage[]) => void): () => void {
    this.listeners.push(listener)
    listener(this.queue)
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener)
    }
  }

  private notifyListeners() {
    for (const listener of this.listeners) {
      try {
        listener([...this.queue])
      } catch (e) {
        console.error('Error in queue listener:', e)
      }
    }
  }

  public enqueue(msg: Omit<QueuedMessage, 'client_msg_id' | 'timestamp' | 'status' | 'retryCount'>): QueuedMessage {
    const client_msg_id = `msg_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`
    const queuedItem: QueuedMessage = {
      ...msg,
      client_msg_id,
      timestamp: Date.now(),
      status: 'queued',
      retryCount: 0,
    }

    this.queue.push(queuedItem)
    this.saveToStorage()
    return queuedItem
  }

  public getQueue(): QueuedMessage[] {
    return [...this.queue]
  }

  public getQueuedForGroup(groupId: number): QueuedMessage[] {
    return this.queue.filter(q => q.group_id === groupId)
  }

  public markStatus(clientMsgId: string, status: QueuedMessage['status'], error?: string) {
    const item = this.queue.find(q => q.client_msg_id === clientMsgId)
    if (item) {
      item.status = status
      if (error) item.error = error
      this.saveToStorage()
    }
  }

  public remove(clientMsgId: string) {
    this.queue = this.queue.filter(q => q.client_msg_id !== clientMsgId)
    this.saveToStorage()
  }

  public async drain(senderFn: (msg: QueuedMessage) => Promise<any>) {
    if (this.isProcessing || !navigator.onLine) return
    this.isProcessing = true

    try {
      const pending = this.queue.filter(q => q.status === 'queued' || q.status === 'failed')
      for (const item of pending) {
        item.status = 'sending'
        this.saveToStorage()
        try {
          await senderFn(item)
          // Successfully transmitted
          item.status = 'sent'
          this.remove(item.client_msg_id)
        } catch (err) {
          item.retryCount += 1
          item.status = 'failed'
          item.error = err instanceof Error ? err.message : 'Network error'
          this.saveToStorage()
        }
      }
    } finally {
      this.isProcessing = false
    }
  }
}

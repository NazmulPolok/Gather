export type ConnectionState = 'idle' | 'connecting' | 'open' | 'reconnecting' | 'paused' | 'closed';

/** The subset of the WebSocket API we use, so tests can supply a fake. */
export type SocketLike = {
  onopen: (() => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  onclose: ((event: { code: number }) => void) | null;
  onerror: (() => void) | null;
  send(data: string): void;
  close(code?: number): void;
};

export type SocketOptions = {
  url: string;
  /** Resolves the current (renewed if needed) JWT, or null when signed out. */
  getToken: () => Promise<string | null>;
  onMessage: (frame: unknown) => void;
  /** Called after the server has accepted our auth. `reconnect` is true for every open after the first. */
  onOpen?: (info: { reconnect: boolean }) => void;
  onState?: (state: ConnectionState) => void;
  /** Send `{"type":"ping"}` this often and treat silence as a dead link. Omit for sockets without a pong. */
  heartbeatMs?: number;
  factory?: (url: string) => SocketLike;
  decode?: (data: unknown) => unknown;
  random?: () => number;
};

const BACKOFF_BASE_MS = 1_000;
const BACKOFF_CAP_MS = 30_000;
const POLICY_VIOLATION = 1008;
const MAX_AUTH_FAILURES = 3;
const NORMAL_CLOSE = 1000;

/** Delay before reconnect attempt `attempt` (0-based): exponential, capped, with jitter in [50%, 100%]. */
export function reconnectDelay(attempt: number, random: () => number): number {
  const cap = Math.min(BACKOFF_CAP_MS, BACKOFF_BASE_MS * 2 ** attempt);
  return Math.round(cap * (0.5 + random() / 2));
}

/**
 * A WebSocket that stays connected: authenticates with a first-message token (never in the URL), backs
 * off with jitter, pauses while offline, and reports `reconnect` so callers can refetch what they missed
 * (WebSocket delivery is not durable).
 */
export class ReconnectingSocket {
  private socket: SocketLike | null = null;
  private state: ConnectionState = 'idle';
  private attempt = 0;
  private authFailures = 0;
  private everOpened = false;
  private online = true;
  private wanted = false;
  private generation = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private heartbeat: ReturnType<typeof setInterval> | null = null;
  private lastFrameAt = 0;

  constructor(private readonly options: SocketOptions) {}

  get connectionState(): ConnectionState {
    return this.state;
  }

  start(): void {
    if (this.wanted) return;
    this.wanted = true;
    this.authFailures = 0;
    void this.connect();
  }

  stop(): void {
    this.wanted = false;
    this.generation += 1;
    this.clearTimers();
    this.detach(NORMAL_CLOSE);
    this.setState('closed');
  }

  send(payload: object): boolean {
    if (this.state !== 'open' || !this.socket) return false;
    this.socket.send(JSON.stringify(payload));
    return true;
  }

  /** Connectivity changed. Going offline pauses; coming back online reconnects immediately. */
  setOnline(online: boolean): void {
    if (online === this.online) return;
    this.online = online;
    if (!this.wanted) return;
    if (!online) {
      this.generation += 1;
      this.clearTimers();
      this.detach(NORMAL_CLOSE);
      this.setState('paused');
    } else {
      this.reconnectNow();
    }
  }

  /** Used when the app returns to the foreground: skip the backoff wait if we are not connected. */
  reconnectNow(): void {
    if (!this.wanted || !this.online || this.state === 'open' || this.state === 'connecting')
      return;
    this.clearTimers();
    this.attempt = 0;
    void this.connect();
  }

  private setState(next: ConnectionState): void {
    if (this.state === next) return;
    this.state = next;
    this.options.onState?.(next);
  }

  private clearTimers(): void {
    if (this.retryTimer) clearTimeout(this.retryTimer);
    if (this.heartbeat) clearInterval(this.heartbeat);
    this.retryTimer = null;
    this.heartbeat = null;
  }

  private detach(code: number): void {
    const socket = this.socket;
    this.socket = null;
    if (!socket) return;
    socket.onopen = socket.onmessage = socket.onclose = socket.onerror = null;
    try {
      socket.close(code);
    } catch {
      // already closed
    }
  }

  private async connect(): Promise<void> {
    if (!this.wanted || !this.online) return;
    const generation = ++this.generation;
    this.setState(this.everOpened ? 'reconnecting' : 'connecting');

    const token = await this.options.getToken();
    if (generation !== this.generation || !this.wanted) return;
    if (!token) {
      this.wanted = false;
      this.setState('closed');
      return;
    }

    const make =
      this.options.factory ?? ((url: string) => new WebSocket(url) as unknown as SocketLike);
    const socket = make(this.options.url);
    this.socket = socket;
    let authenticated = false;

    socket.onopen = () => {
      socket.send(JSON.stringify({ type: 'auth', token }));
    };
    socket.onmessage = (event) => {
      if (generation !== this.generation) return;
      this.lastFrameAt = Date.now();
      const frame = (this.options.decode ?? ((d: unknown) => d))(event.data);
      if (frame === undefined) return;
      if (!authenticated) {
        authenticated = true;
        this.onAuthenticated();
      }
      this.options.onMessage(frame);
    };
    socket.onclose = (event) => {
      if (generation !== this.generation) return;
      this.socket = null;
      this.clearTimers();
      if (event.code === POLICY_VIOLATION && !authenticated) {
        this.authFailures += 1;
        if (this.authFailures >= MAX_AUTH_FAILURES) {
          // The token is being rejected repeatedly: stop instead of hammering the server.
          this.wanted = false;
          this.setState('closed');
          return;
        }
      }
      this.scheduleRetry();
    };
    socket.onerror = () => {
      // `onclose` always follows; reconnection is handled there.
    };
  }

  private onAuthenticated(): void {
    const reconnect = this.everOpened;
    this.everOpened = true;
    this.attempt = 0;
    this.authFailures = 0;
    this.setState('open');
    const interval = this.options.heartbeatMs;
    if (interval) {
      this.lastFrameAt = Date.now();
      this.heartbeat = setInterval(() => {
        if (Date.now() - this.lastFrameAt > interval * 2) {
          this.dropAndRetry();
          return;
        }
        this.send({ type: 'ping' });
      }, interval);
    }
    this.options.onOpen?.({ reconnect });
  }

  private dropAndRetry(): void {
    this.generation += 1;
    this.clearTimers();
    this.detach(NORMAL_CLOSE);
    this.scheduleRetry();
  }

  private scheduleRetry(): void {
    if (!this.wanted) return;
    if (!this.online) {
      this.setState('paused');
      return;
    }
    this.setState('reconnecting');
    const delay = reconnectDelay(this.attempt, this.options.random ?? Math.random);
    this.attempt += 1;
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      void this.connect();
    }, delay);
  }
}

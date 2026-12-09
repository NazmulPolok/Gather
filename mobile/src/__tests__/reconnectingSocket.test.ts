import { ReconnectingSocket, reconnectDelay, type SocketLike } from '@/realtime/ReconnectingSocket';

class FakeSocket implements SocketLike {
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onclose: ((e: { code: number }) => void) | null = null;
  onerror: (() => void) | null = null;
  sent: string[] = [];
  closed = false;
  send(d: string) {
    this.sent.push(d);
  }
  close() {
    this.closed = true;
  }
}

function setup(opts: { token?: string | null } = {}) {
  const sockets: FakeSocket[] = [];
  const urls: string[] = [];
  const opens: boolean[] = [];
  const states: string[] = [];
  const socket = new ReconnectingSocket({
    url: 'wss://api.test/api/ws',
    getToken: async () => (opts.token === undefined ? 'tok' : opts.token),
    onMessage: () => undefined,
    onOpen: ({ reconnect }) => opens.push(reconnect),
    onState: (s) => states.push(s),
    random: () => 1,
    factory: (url) => {
      urls.push(url);
      const s = new FakeSocket();
      sockets.push(s);
      return s;
    },
  });
  return { socket, sockets, urls, opens, states };
}

async function flush() {
  await Promise.resolve();
  await Promise.resolve();
}

describe('reconnectDelay', () => {
  it('grows exponentially, caps at 30 s and applies jitter', () => {
    expect(reconnectDelay(0, () => 1)).toBe(1000);
    expect(reconnectDelay(3, () => 1)).toBe(8000);
    expect(reconnectDelay(10, () => 1)).toBe(30000);
    expect(reconnectDelay(2, () => 0)).toBe(2000);
  });
});

describe('ReconnectingSocket', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('authenticates with a first message and keeps the token out of the URL', async () => {
    const { socket, sockets, urls, opens } = setup();
    socket.start();
    await flush();
    sockets[0]!.onopen?.();
    expect(JSON.parse(sockets[0]!.sent[0]!)).toEqual({ type: 'auth', token: 'tok' });
    expect(urls[0]).not.toContain('tok');
    sockets[0]!.onmessage?.({ data: { type: 'presence_state' } });
    expect(socket.connectionState).toBe('open');
    expect(opens).toEqual([false]);
  });

  it('reconnects with backoff after a drop and flags the reconnect', async () => {
    const { socket, sockets, opens } = setup();
    socket.start();
    await flush();
    sockets[0]!.onopen?.();
    sockets[0]!.onmessage?.({ data: {} });
    sockets[0]!.onclose?.({ code: 1006 });
    expect(socket.connectionState).toBe('reconnecting');
    expect(sockets).toHaveLength(1);
    jest.advanceTimersByTime(999);
    expect(sockets).toHaveLength(1);
    jest.advanceTimersByTime(1);
    await flush();
    expect(sockets).toHaveLength(2);
    sockets[1]!.onopen?.();
    sockets[1]!.onmessage?.({ data: {} });
    expect(opens).toEqual([false, true]);
  });

  it('doubles the delay while the server stays unreachable', async () => {
    const { socket, sockets } = setup();
    socket.start();
    await flush();
    sockets[0]!.onclose?.({ code: 1006 });
    jest.advanceTimersByTime(1000);
    await flush();
    sockets[1]!.onclose?.({ code: 1006 });
    jest.advanceTimersByTime(1999);
    expect(sockets).toHaveLength(2);
    jest.advanceTimersByTime(1);
    await flush();
    expect(sockets).toHaveLength(3);
  });

  it('stops after repeated auth rejections (1008)', async () => {
    const { socket, sockets } = setup();
    socket.start();
    for (let i = 0; i < 3; i += 1) {
      await flush();
      sockets[i]!.onclose?.({ code: 1008 });
      jest.advanceTimersByTime(60_000);
    }
    await flush();
    expect(socket.connectionState).toBe('closed');
    expect(sockets).toHaveLength(3);
  });

  it('pauses offline and reconnects at once when back online', async () => {
    const { socket, sockets } = setup();
    socket.start();
    await flush();
    sockets[0]!.onopen?.();
    sockets[0]!.onmessage?.({ data: {} });
    socket.setOnline(false);
    expect(socket.connectionState).toBe('paused');
    expect(sockets[0]!.closed).toBe(true);
    socket.setOnline(true);
    await flush();
    expect(sockets).toHaveLength(2);
  });

  it('does not connect without a token', async () => {
    const { socket, sockets } = setup({ token: null });
    socket.start();
    await flush();
    expect(sockets).toHaveLength(0);
    expect(socket.connectionState).toBe('closed');
  });

  it('send only works while open', async () => {
    const { socket, sockets } = setup();
    socket.start();
    await flush();
    expect(socket.send({ type: 'typing' })).toBe(false);
    sockets[0]!.onopen?.();
    sockets[0]!.onmessage?.({ data: {} });
    expect(socket.send({ type: 'typing' })).toBe(true);
  });
});

/** `http://host` becomes `ws://host` and `https://host` becomes `wss://host`. */
export function toWebSocketUrl(apiUrl: string, path: string): string {
  return `${apiUrl.replace(/^http/i, 'ws')}${path}`;
}

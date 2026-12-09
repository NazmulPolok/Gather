/** Builds an unsigned JWT-shaped string for tests (the app only reads `exp`). */
export function base64Url(value: object): string {
  return btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function jwtExpiringIn(ms: number): string {
  return `${base64Url({ alg: 'HS256' })}.${base64Url({ sub: '1', exp: Math.floor((Date.now() + ms) / 1000) })}.sig`;
}

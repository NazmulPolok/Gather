/** Cleartext HTTP and WS are only acceptable while developing against a local backend. */
export function checkApiUrl(raw: string | undefined, variant: string): string[] {
  if (!raw) return ['EXPO_PUBLIC_API_URL is not set'];
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return ['EXPO_PUBLIC_API_URL is not a valid URL'];
  }
  const problems: string[] = [];
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    problems.push('must start with http:// or https://');
  }
  if (variant === 'production' && url.protocol !== 'https:') {
    problems.push('production builds must use https:// (and therefore wss://)');
  }
  return problems;
}

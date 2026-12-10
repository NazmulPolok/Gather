// Legacy product-share marker stored inside message bodies by the web app:
//   <shopping-bag emoji> [Product: NAME | $PRICE] - IMAGE_URL
// The format must stay byte-compatible so web and mobile render shared products identically.
// This file is the only place (besides the emoji picker) allowed to contain the emoji.
const MARKER_PREFIX = '\u{1F6CD}\u{FE0F} [Product:';
const MARKER_PATTERN = /\u{1F6CD}\u{FE0F} \[Product: (.*?) \| (\$.*?)\] - (.*)/u;

export type ProductShare = { name: string; price: string; imageUrl: string };

export function parseProductShare(body: string | null | undefined): ProductShare | null {
  if (!body?.startsWith(MARKER_PREFIX)) return null;
  const match = MARKER_PATTERN.exec(body);
  if (!match) return null;
  const [, name = '', price = '', imageUrl = ''] = match;
  return { name, price, imageUrl };
}

/**
 * Builds the body the web app sends when sharing a product, byte for byte:
 * `<emoji> [Product: NAME | $PRICE] - IMAGE_URL`. The parser splits on " | " and "]", so those two
 * characters are replaced inside the name (the web has the same limitation and would mis-render them).
 */
export function buildProductShare(product: {
  name: string;
  price: number;
  imageUrl: string;
}): string {
  const name = product.name.replace(/\s+/g, ' ').replace(/\|/g, '/').replace(/\]/g, ')').trim();
  return `${MARKER_PREFIX} ${name} | $${product.price.toFixed(2)}] - ${product.imageUrl}`;
}


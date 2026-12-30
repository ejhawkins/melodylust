// A pasted store link's product, as the Want List keeps it: the shape plus the browser-safe helpers.
// The page reading itself lives in product-page.ts (server only, it parses HTML).

export type ProductLink = {
  url: string;
  name: string;
  brand: string;
  /** Null when the page states no price. */
  price: number | null;
  /** ISO 4217 code, "" when unknown. */
  currency: string;
  /** Absolute https photo, "" when none. */
  image: string;
  /** The store's name, or its hostname. */
  site: string;
};

/** A typed-or-pasted link as a full https address, or null when it isn't a web address at all. */
export function normaliseProductUrl(value: string): string | null {
  const text = value.trim();
  if (!text || /\s/.test(text) || text.length > 2000) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    if (!['https:', 'http:'].includes(url.protocol) || !url.hostname.includes('.')) return null;
    return url.href;
  } catch { return null; }
}

/** "1.290,00", "$1,290", "1290" → 1290. Null for anything that isn't a positive price. */
export function readPrice(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) && value > 0 ? value : null;
  if (typeof value !== 'string') return null;
  let digits = value.replace(/[^\d.,]/g, '');
  if (!digits) return null;
  // The last separator followed by one or two digits is the decimal point ("1290.0", "1.290,00");
  // one followed by three groups thousands ("1,290", "1.290").
  const decimal = /[.,](\d{1,2})$/.exec(digits);
  digits = decimal ? `${digits.slice(0, decimal.index).replace(/[.,]/g, '')}.${decimal[1]}` : digits.replace(/[.,]/g, '');
  const price = Number(digits);
  return Number.isFinite(price) && price > 0 ? price : null;
}

/** How the Want List shows a pasted product's price: "$1,290", "1,290 EUR" when the symbol is unknown, "" without one. */
export function productPrice(product: Pick<ProductLink, 'price' | 'currency'>) {
  if (product.price === null) return '';
  if (!product.currency) return new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(product.price);
  try { return new Intl.NumberFormat('en-US', { style: 'currency', currency: product.currency, maximumFractionDigits: product.price % 1 ? 2 : 0 }).format(product.price); }
  catch { return `${product.price} ${product.currency}`; }
}

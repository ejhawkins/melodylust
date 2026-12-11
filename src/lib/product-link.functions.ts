import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { normaliseProductUrl, type ProductLink } from './product-link';

export type ProductLinkResult =
  /** The page named its product: add it as is. */
  | { status: 'ok'; product: ProductLink; message: '' }
  /** Read, but without a product name (a sign-in wall, a search page): the reader finishes it by hand. */
  | { status: 'partial'; product: ProductLink; message: string }
  /** Nothing usable: not a web address, a private one, the store refused, too slow, or too many requests. */
  | { status: 'invalid' | 'blocked' | 'busy'; product: null; message: string };

// Each lookup fetches a stranger's page, so the server keeps it cheap and hard to misuse:
// the SSRF guard (resolveArticleURL) refuses private and local addresses and pins each hop to a checked address,
// pages are read up to a cap with a timeout, only the product's fields go back (never the page), answers are
// cached by link for six hours, and one server instance runs at most LIMIT lookups a minute.
const READ = { maxBytes: 1_500_000, timeoutMs: 8000, userAgent: 'MelodyLustProductLink/1.0' };
const TTL = 6 * 60 * 60 * 1000;
const LIMIT = 30;
const cache = new Map<string, { at: number; result: Promise<ProductLinkResult> }>();
let windowStart = 0;
let windowCount = 0;

function underLimit(now: number) {
  if (now - windowStart > 60_000) { windowStart = now; windowCount = 0; }
  windowCount += 1;
  return windowCount <= LIMIT;
}

async function lookup(url: string): Promise<ProductLinkResult> {
  const [{ fetchPublicPage, PageReadError }, { parseProductPage }] = await Promise.all([import('./link-preview.server'), import('./product-page')]);
  try {
    const page = await fetchPublicPage(url, READ);
    const product = parseProductPage(page.html, page.url);
    if (product.name) return { status: 'ok', product, message: '' };
    return { status: 'partial', product, message: `${product.site} didn't name the piece on that page. Add the name yourself and save it.` };
  } catch (failure) {
    const host = new URL(url).hostname;
    console.info('[ProductLink] unread', host, failure instanceof PageReadError ? failure.status || failure.message : 'error');
    const message = failure instanceof PageReadError ? failure.message : 'That page could not be read.';
    return { status: 'blocked', product: null, message: `${message} You can still add it by hand.` };
  }
}

/** A pasted store link → its product's name, brand, price and photo, read from the page's own metadata. */
export const extractProductFromUrl = createServerFn({ method: 'POST' })
  .inputValidator((input: unknown) => z.object({ url: z.string().trim().min(1).max(2000) }).strict().parse(input))
  .handler(async ({ data }): Promise<ProductLinkResult> => {
    const url = normaliseProductUrl(data.url);
    if (!url) return { status: 'invalid', product: null, message: 'Paste a full store link, like https://www.ssense.com/…' };
    const now = Date.now();
    const hit = cache.get(url);
    if (hit && now - hit.at < TTL) return hit.result;
    if (!underLimit(now)) return { status: 'busy', product: null, message: 'Too many links at once. Try again in a minute.' };
    if (cache.size >= 300) cache.delete(cache.keys().next().value!); // drop the oldest
    const result = lookup(url);
    cache.set(url, { at: now, result });
    // A refusal may be temporary, so only good answers stay cached.
    void result.then(answer => { if (answer.status !== 'ok') cache.delete(url); });
    return result;
  });

import { createServerFn } from '@tanstack/react-start';
import { createRateLimiter } from './rate-limit';
import { readWardrobe, WARDROBE_PROMPT, wardrobeInputSchema, wornBy, type WardrobeArticle, type WardrobePiece, type WardrobeResponse } from './wardrobe';
import type { WardrobeStore } from './wardrobe-store.server';

const BATCH = 6;
const limiter = createRateLimiter({ limit: 20, windowMs: 60 * 60_000 });
let store: WardrobeStore | undefined;
// Articles being read right now, so two readers asking together pay for one reading.
const reading = new Map<string, Promise<void>>();

async function openStore() {
  if (store) return store;
  const [{ getDb }, { diskWardrobe, supabaseWardrobe }] = await Promise.all([import('./db.server'), import('./wardrobe-store.server')]);
  const db = getDb();
  return (store = db ? supabaseWardrobe(db) : diskWardrobe());
}

/** Reads the articles nobody has read yet, a few to a request. One failed request never loses the others. */
async function readNew(articles: WardrobeArticle[], shelf: WardrobeStore, request: Request) {
  const [{ wardrobeKey }, { readAIJSON }] = await Promise.all([import('./wardrobe-store.server'), import('./ai/read-json.server')]);
  const saved = await shelf.read();
  const unread = articles.filter(a => !saved[wardrobeKey(a)] && !reading.has(wardrobeKey(a)));
  for (let start = 0; start < unread.length; start += BATCH) {
    const batch = unread.slice(start, start + BATCH);
    const work = readAIJSON(WARDROBE_PROMPT, { articles: batch.map(({ title, summary }, id) => ({ id: String(id), title, summary })) }, request)
      .then(payload => {
        // Not the shape asked for: leave these unread, rather than remembering them as empty.
        if (!payload || typeof payload !== 'object' || !('pieces' in payload)) throw new Error('The AI returned no list of pieces.');
        const pieces = readWardrobe(payload, batch);
        return shelf.save(Object.fromEntries(batch.map((article, i) => [wardrobeKey(article), pieces[i] ?? []])));
      }).finally(() => { for (const article of batch) reading.delete(wardrobeKey(article)); });
    for (const article of batch) reading.set(wardrobeKey(article), work);
  }
  const results = await Promise.allSettled(new Set(articles.flatMap(a => reading.get(wardrobeKey(a)) ?? [])));
  const failure = results.find(r => r.status === 'rejected');
  if (failure) console.error('[Wardrobe] could not read some articles', failure.reason instanceof Error ? failure.reason.message : failure.reason);
  return !failure;
}

/** The pieces the articles describe for one search. */
export const openWardrobe = createServerFn({ method: 'POST' })
  .inputValidator((input: unknown) => wardrobeInputSchema.parse(input))
  .handler(async ({ data }): Promise<WardrobeResponse> => {
    try {
      const [{ getAIProvider }, { readTrackerDocuments }, { wardrobeKey }, { getRequest }, { clientKey }] = await Promise.all([
        import('./ai/read-json.server'), import('./article-tracker.server'), import('./wardrobe-store.server'), import('@tanstack/react-start/server'), import('./client-key.server')]);
      if (!getAIProvider()) return { status: 'not_configured', pieces: [] };
      // Not tied to this visitor: a reading already paid for is finished and kept, even if they leave the page.
      const request = new Request(getRequest().url);
      const wanted = new Set(data.urls);
      const collection: WardrobeArticle[] = await readTrackerDocuments();
      const found: WardrobeArticle[] = data.found && data.artist
        ? (await (await import('./scout.functions')).scoutArtistArticles({ data: { name: data.artist } })).articles : [];
      const mine = [...collection.filter(a => wanted.has(a.url)), ...found.filter(a => !wanted.has(a.url))];
      const shelf = await openStore();
      const before = await shelf.read();
      const unread = mine.some(a => !before[wardrobeKey(a)]);
      const allowed = !unread || limiter.allow(await clientKey());
      const complete = allowed && await readNew(mine, shelf, request);
      const saved = await shelf.read();
      const pieces = wornBy(data.artist, mine.flatMap((a): WardrobePiece[] => saved[wardrobeKey(a)] ?? []));
      if (process.env['NODE_ENV'] !== 'production' || process.env['MELODYLUST_DEBUG'] === '1') console.info('[Wardrobe]', { artist: data.artist, articles: mine.length, pieces: pieces.length });
      return { status: !allowed ? 'rate_limited' : complete || pieces.length ? 'ok' : 'unavailable', pieces };
    } catch (failure) {
      console.error('[Wardrobe] failed', failure instanceof Error ? failure.message : failure);
      return { status: 'unavailable', pieces: [] };
    }
  });

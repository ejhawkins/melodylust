// Where read pieces are kept, one entry per article, so the wardrobe grows with every search and no article is read twice.
// Supabase's product_cache table when it is connected; otherwise a file in .cache/ (ignored by git).
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { WardrobeArticle, WardrobePiece } from './wardrobe';

// Bump to read every article again after improving the instructions.
const PREFIX = 'wardrobe|v2|';
export const wardrobeKey = (article: WardrobeArticle) => PREFIX + createHash('sha256').update([article.url, article.title, article.summary].join('\u001e')).digest('hex').slice(0, 32);

type Shelves = Record<string, WardrobePiece[]>;
export type WardrobeStore = { read(): Promise<Shelves>; save(added: Shelves): Promise<void> };
const report = (what: string, failure: unknown) => console.error(`[Wardrobe] ${what}`, failure instanceof Error ? failure.message : failure);

export function diskWardrobe(dir = process.env['MELODYLUST_CACHE_DIR'] || (process.env['VERCEL'] ? '/tmp/melodylust-cache' : '.cache')): WardrobeStore {
  const file = join(dir, 'wardrobe.json');
  let loaded: Promise<Shelves> | undefined;
  const read = () => (loaded ??= readFile(file, 'utf8').then(text => JSON.parse(text) as Shelves).catch(() => ({})));
  let queue = Promise.resolve();
  return { read, save: added => (queue = queue.then(async () => {
    const shelves = { ...(await read()), ...added };
    loaded = Promise.resolve(shelves);
    try { await mkdir(dir, { recursive: true }); await writeFile(file, JSON.stringify(shelves)); } catch (failure) { report('could not save', failure); }
  })) };
}

export function supabaseWardrobe(db: Pick<SupabaseClient, 'from'>): WardrobeStore {
  let loaded: Promise<Shelves> | undefined;
  const all = async () => {
    const shelves: Shelves = {};
    for (let start = 0; ; start += 500) {
      const { data, error } = await db.from('product_cache').select('key,products').like('key', `${PREFIX}%`).order('key').range(start, start + 499);
      if (error) throw new Error(error.message);
      for (const row of data ?? []) shelves[row.key as string] = row.products as WardrobePiece[];
      if (!data || data.length < 500) return shelves;
    }
  };
  const read = () => (loaded ??= all().catch(failure => { report('could not read', failure); loaded = undefined; return {}; }));
  return { read, save: async added => {
    loaded = Promise.resolve({ ...(await read()), ...added });
    const { error } = await db.from('product_cache').upsert(Object.entries(added).map(([key, products]) => ({ key, products })), { onConflict: 'key' });
    if (error) report('could not save', error.message);
  } };
}

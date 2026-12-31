import { createServerFn } from '@tanstack/react-start';
import published from '@/data/show-notes.json';
import { readStoredShowNotes, SHOW_NOTES_PREFIX, type ShowNotes } from './show-notes';

const valid = (rows: (readonly [string, unknown])[]) => Object.fromEntries(rows.flatMap(([key, value]) => {
  const notes = readStoredShowNotes(value);
  return notes ? [[key, notes] as const] : [];
}));

/** Every saved set of show notes, by showKey. Notes are written ahead of time by scripts/show-notes.ts; this only reads.
 *  src/data/show-notes.json is a copy of the ones already published, for wherever the database isn't connected or doesn't
 *  answer; a saved row always wins over its copy. */
export const getShowNotes = createServerFn({ method: 'GET' }).handler(async (): Promise<Record<string, ShowNotes>> => {
  const { getDb } = await import('./db.server');
  const db = getDb();
  const copy = valid(Object.entries(published));
  if (!db) return copy;

  const { data, error } = await db.from('product_cache').select('key,products').like('key', `${SHOW_NOTES_PREFIX}%`).limit(500);
  if (error) {
    console.error('[Show notes] could not load notes', error.message);
    return copy;
  }
  return { ...copy, ...valid((data ?? []).map(row => [row.key as string, row.products] as const)) };
});

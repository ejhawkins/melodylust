import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it, vi } from 'vitest';
import { diskWardrobe, supabaseWardrobe, wardrobeKey } from './wardrobe-store.server';

const piece = { name: 'Red dress', category: 'Dresses' as const, designer: null, wornBy: 'Cleo Hart', detail: 'A red dress', source: { title: 'Best looks', publication: 'Paper', url: 'https://x.test/1' } };

it('remembers read articles after a restart, including those with no pieces', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'wardrobe-'));
  try {
    const first = diskWardrobe(dir);
    await Promise.all([first.save({ a: [piece] }), first.save({ b: [] })]);
    expect(await diskWardrobe(dir).read()).toEqual({ a: [piece], b: [] });
  } finally { await rm(dir, { recursive: true, force: true }); }
});

it('reads only its own rows of the shared table, and saves one per article', async () => {
  const upsert = vi.fn(async () => ({ error: null }));
  const like = vi.fn(() => ({ order: () => ({ range: async () => ({ data: [{ key: 'wardrobe|v2|a', products: [piece] }], error: null }) }) }));
  const store = supabaseWardrobe({ from: () => ({ select: () => ({ like }), upsert }) } as never);
  expect(await store.read()).toEqual({ 'wardrobe|v2|a': [piece] });
  expect(like).toHaveBeenCalledWith('key', 'wardrobe|v2|%');
  await store.save({ 'wardrobe|v2|b': [] });
  expect(upsert).toHaveBeenCalledWith([{ key: 'wardrobe|v2|b', products: [] }], { onConflict: 'key' });
});

it('reads an article again when its text changes', () => {
  const article = { url: 'https://x.test/1', title: 'T', publication: 'P', summary: 'One' };
  expect(wardrobeKey(article)).not.toBe(wardrobeKey({ ...article, summary: 'Two' }));
});

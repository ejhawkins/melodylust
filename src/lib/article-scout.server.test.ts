import { beforeEach, expect, it, vi } from 'vitest';
import { SCOUT_DOMAINS } from './article-scout';

const mocks = vi.hoisted(() => ({ generateText: vi.fn(), webSearch: vi.fn((options: unknown) => options) }));
vi.mock('ai', () => ({ generateText: mocks.generateText }));
vi.mock('@ai-sdk/openai', () => ({ createOpenAI: () => ({ responses: (id: string) => id, tools: { webSearch: mocks.webSearch } }) }));
import { searchScoutArticles } from './article-scout.server';

const answer = (url: string) => ({ text: JSON.stringify({ articles: [{ url }] }), steps: [], sources: [{ sourceType: 'url', url }] });
beforeEach(() => { mocks.generateText.mockReset(); mocks.webSearch.mockClear(); vi.spyOn(console, 'error').mockImplementation(() => {}); });

it('searches every magazine exactly once, in groups at the same time, and puts the answers together', async () => {
  for (const n of [1, 2, 3]) mocks.generateText.mockResolvedValueOnce(answer(`https://x.test/${n}`));
  const found = await searchScoutArticles('test-key', 'Ana Vale');
  const asked = mocks.webSearch.mock.calls.flatMap(([options]) => (options as { filters: { allowedDomains: string[] } }).filters.allowedDomains);
  expect([...asked].sort()).toEqual([...SCOUT_DOMAINS].sort());
  expect(found.cited).toEqual(['https://x.test/1', 'https://x.test/2', 'https://x.test/3']);
  expect(found.payload.articles).toHaveLength(3);
});

it('keeps what was found when one group fails, and fails only when all do', async () => {
  mocks.generateText.mockRejectedValueOnce(new Error('slow')).mockResolvedValueOnce(answer('https://x.test/2')).mockResolvedValueOnce({ text: '{}', steps: [], sources: [] });
  expect((await searchScoutArticles('test-key', 'Ana Vale')).payload.articles).toEqual([{ url: 'https://x.test/2' }]);
  mocks.generateText.mockRejectedValue(new Error('no key'));
  await expect(searchScoutArticles('test-key', 'Ana Vale')).rejects.toThrow('no key');
});

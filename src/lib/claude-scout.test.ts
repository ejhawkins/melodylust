import { describe, expect, it } from 'vitest';
import { readScoutCandidates, SCOUT_DOMAINS } from './article-scout';
import { CLAUDE_DOMAINS, claudeScoutArgs, readClaudeScout } from './claude-scout';

const real = 'https://www.elle.com/fashion/usher-tour/';
const article = (url: string) => ({ url, publication: 'ELLE', published_at: '2024-02-12', title: 'Usher on tour', summary: 'Usher opened the tour in a crystal-covered couture coat.', categories: [] });
const stream = (...lines: unknown[]) => lines.map(line => JSON.stringify(line)).join('\n');
const search = { type: 'assistant', message: { content: [{ type: 'tool_use', id: 's1', name: 'WebSearch', input: { query: 'Usher style' } }] } };
const found = (id: string, content: unknown, extra = {}) => ({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, content, ...extra }] } });
const answer = (articles: unknown[]) => ({ type: 'result', is_error: false, result: '```json\n' + JSON.stringify({ articles }) + '\n```' });
const links = (...urls: string[]) => `Web search results for query: "Usher style"\n\nLinks: ${JSON.stringify(urls.map(url => ({ title: 'A [title]', url })))}\n\nSome prose about https://www.elle.com/prose-only/`;

describe('the Claude article search', () => {
  it('keeps an article its search returned and drops one Claude made up', () => {
    const { payload, cited, failure } = readClaudeScout(stream(search, found('s1', links(real)), answer([article(real), article('https://www.elle.com/made-up/')])));
    expect(failure).toBeNull();
    const { accepted, rejected } = readScoutCandidates(payload, cited, [], 'Usher');
    expect(accepted.map(a => a.url)).toEqual(['https://elle.com/fashion/usher-tour']);
    expect(rejected.map(r => r.reason)).toEqual(['not a cited search result']);
  });

  it('counts only search results as sources: not prose, opened pages or failed searches', () => {
    const opened = { type: 'assistant', message: { content: [{ type: 'tool_use', id: 'f1', name: 'WebFetch' }, { type: 'tool_use', id: 's2', name: 'WebSearch' }] } };
    const { cited } = readClaudeScout(stream(search, opened, found('s1', [{ type: 'text', text: links(real) }]), found('f1', links('https://www.elle.com/page/')), found('s2', links('https://www.elle.com/failed/'), { is_error: true }), answer([])));
    expect(cited).toEqual([real]);
  });

  it('reports a failure instead of an empty result', () => {
    expect(readClaudeScout(stream({ type: 'result', is_error: true, result: 'Credit balance is too low' })).failure).toBe('Credit balance is too low');
    expect(readClaudeScout('not json').failure).toBe('no answer');
  });

  it('lets Claude search and open the allowed publications only', () => {
    const args = claudeScoutArgs('Usher', 8);
    expect(args[args.indexOf('--tools') + 1]).toBe('WebSearch,WebFetch');
    const allowed = args[args.indexOf('--allowedTools') + 1]!.split(',');
    expect(allowed).toHaveLength(1 + CLAUDE_DOMAINS.length * 2);
    expect(allowed).not.toContain('WebFetch');
    expect(CLAUDE_DOMAINS.every(domain => SCOUT_DOMAINS.includes(domain))).toBe(true);
    expect(args.at(-2)).toBe('--'); // an artist's name can never become an option
  });
});

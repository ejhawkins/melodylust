// The OpenAI web search behind the article scout, shared by `npm run scout` and the live
// artist search. Server-only: the key is passed in by the caller, which reads it from env.

import { createOpenAI } from '@ai-sdk/openai';
import { generateText } from 'ai';
import { parseScoutJson, SCOUT_DOMAINS, scoutPrompt } from './article-scout.ts';

const GROUPS = 3;

/** Searches the allowed publications for `artist`, a third of them at a time and all at once: about twice as quick as one long
 *  search, and no title crowds out the rest. Returns the model's JSON and every URL the search itself returned, so only cited
 *  pages can become candidates. A group that fails is left out; it throws only when none answered. */
export async function searchScoutArticles(apiKey: string, artist: string, limit = 12, signal?: AbortSignal) {
  const answers = await Promise.allSettled(Array.from({ length: GROUPS }, (_, group) =>
    searchGroup(apiKey, artist, Math.ceil(limit / GROUPS), SCOUT_DOMAINS.filter((_, i) => i % GROUPS === group), signal)));
  const found = answers.flatMap(answer => answer.status === 'fulfilled' ? [answer.value] : []);
  const failed = answers.find(answer => answer.status === 'rejected');
  if (failed && !found.length) throw failed.reason;
  if (failed) console.error('[Scout] some magazines could not be searched', failed.reason instanceof Error ? failed.reason.message : failed.reason);
  return { payload: { articles: found.flatMap(({ payload }) => articlesIn(payload)) }, cited: found.flatMap(({ cited }) => cited) };
}

const articlesIn = (payload: unknown): unknown[] => payload && typeof payload === 'object' && 'articles' in payload && Array.isArray(payload.articles) ? payload.articles : [];

async function searchGroup(apiKey: string, artist: string, limit: number, domains: string[], signal?: AbortSignal) {
  const openai = createOpenAI({ apiKey });
  const result = await generateText({
    model: openai.responses(process.env['MELODYLUST_SCOUT_MODEL'] || 'gpt-6.1-terra'),
    tools: { web_search: openai.tools.webSearch({ filters: { allowedDomains: domains }, searchContextSize: 'low' }) },
    providerOptions: { openai: { reasoningEffort: 'low' } },
    prompt: scoutPrompt(artist, limit),
    ...(signal ? { abortSignal: signal } : {}),
  });
  // Every URL the search itself returned: citations on the answer plus the tool's own source list.
  const cited = [
    ...result.steps.flatMap(step => step.sources),
    ...result.sources,
  ].flatMap(source => (source.sourceType === 'url' ? [source.url] : []));
  for (const output of result.steps.flatMap(step => step.toolResults)) {
    const sources = (output.output as { sources?: { type: string; url?: string }[] } | undefined)?.sources ?? [];
    for (const source of sources) if (source.type === 'url' && source.url) cited.push(source.url);
  }
  return { payload: parseScoutJson(result.text), cited };
}

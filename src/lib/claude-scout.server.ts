import { claudeScoutArgs, readClaudeScout } from './claude-scout';
import { claudeFailure, runClaude } from './ai/read-json.server';

/** The same answer shape as searchScoutArticles, from Claude Code on this Mac. Searching and opening pages takes a minute or two. */
export async function searchScoutWithClaude(artist: string, limit = 8) {
  const stream = await runClaude(claudeScoutArgs(artist, limit), AbortSignal.timeout(300000), { timeout: 200000, maxBuffer: 20000000 });
  const { payload, cited, failure } = readClaudeScout(stream);
  if (failure) throw claudeFailure(failure);
  return { payload, cited };
}

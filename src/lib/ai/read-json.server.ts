import { execFile } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export class AIConnectionError extends Error {}

export function getAIProvider() {
  const selected = process.env['MELODYLUST_AI_PROVIDER'];
  if (selected === 'claude') return 'claude';
  if (selected === 'gemini') return 'gemini';
  if (selected && selected !== 'openai' && selected !== 'lovable') throw new AIConnectionError('Unsupported AI provider configuration.');
  if (selected !== 'lovable' && process.env['OPENAI_API_KEY']) return 'openai';
  if (selected !== 'openai' && process.env['LOVABLE_API_KEY']) return 'lovable';
  return null;
}

export function claudeFailure(output: string) {
  if (/usage limit|rate.?limit|hit your limit|limit reached|quota/i.test(output)) return new AIConnectionError('Claude has reached its usage limit. Try again after your account resets.');
  if (/credit balance|insufficient credits|not enough credits/i.test(output)) return new AIConnectionError('Claude reported insufficient API credit. This is separate from a subscription usage reset. Check your Claude account connection on your Mac.');
  if (/not logged|log.?in|authenticat|invalid.*key/i.test(output)) return new AIConnectionError('Claude needs authentication or account access. Sign in directly in your Mac terminal.');
  return new AIConnectionError('Claude could not complete this request. Check the Claude CLI on your Mac.');
}

// Three at a time on this Mac; the next waits for a free place.
const CLAUDE_PLACES = 3;
let claudeRunning = 0;
const claudeWaiting: (() => void)[] = [];

/** The Claude app's own login answers, so session variables from whatever started this server are left out. */
const claudeEnv = () => Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^(CLAUDECODE$|CLAUDE_CODE_|ANTHROPIC_)/.test(name)));

/** Runs the Claude command line in an empty folder and returns what it printed. */
export async function runClaude(args: string[], signal: AbortSignal, { timeout = 60000, maxBuffer = 1000000 } = {}) {
  if (claudeRunning >= CLAUDE_PLACES) await new Promise<void>(resolve => { claudeWaiting.push(resolve); });
  else claudeRunning++;
  try {
    signal.throwIfAborted();
    const directory = await mkdtemp(join(tmpdir(), 'melodylust-reader-'));
    try {
      return await new Promise<string>((resolve, reject) => {
        const child = execFile(process.env['CLAUDE_CLI_PATH'] || 'claude', args, { cwd: directory, env: claudeEnv() as NodeJS.ProcessEnv, encoding: 'utf8', timeout, maxBuffer, signal }, (failure, output, stderr) => {
          if (failure) {
            if ('code' in failure && failure.code === 'ENOENT') reject(new AIConnectionError('Claude CLI was not found. Configure CLAUDE_CLI_PATH on your Mac.'));
            else if (signal.aborted || failure.killed) reject(new AIConnectionError('Claude took too long or the request was cancelled. Please try again.'));
            else reject(claudeFailure(`${output}\n${stderr}`));
          } else resolve(output);
        });
        child.stdin?.end();
      });
    } finally { await rm(directory, { recursive: true, force: true }); }
  } finally {
    // The place passes straight to whoever is next, or is given back.
    const next = claudeWaiting.shift();
    if (next) next(); else claudeRunning--;
  }
}

export async function readClaudeJSON(instructions: string, input: unknown, signal: AbortSignal) {
  const payload = JSON.stringify(input);
  if (Buffer.byteLength(payload) > 180000) throw new AIConnectionError('Too much text for one Claude request. Use a smaller article batch.');
  const prompt = `${instructions}\nUse only the supplied data below. Do not use tools, read files, browse, or execute commands. Return only valid JSON.\n${payload}`;
  const stdout = await runClaude([
    '--print', '--output-format', 'json', '--no-session-persistence', '--strict-mcp-config', '--setting-sources', '', '--model', 'sonnet', '--tools', '',
    '--', prompt,
  ], signal, { timeout: 120000 });
  let envelope: unknown;
  try { envelope = JSON.parse(stdout); }
  catch { throw new AIConnectionError('Claude returned an unreadable response. No article data was loaded.'); }
  if (!envelope || typeof envelope !== 'object' || !('result' in envelope) || typeof envelope.result !== 'string') throw new AIConnectionError('Claude returned an unreadable response. No article data was loaded.');
  if (('is_error' in envelope && envelope.is_error) || ('role' in envelope && envelope.role === 'system')) throw claudeFailure(envelope.result);
  try { return JSON.parse(envelope.result.replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, '')) as unknown; }
  catch { throw new AIConnectionError('Claude did not return valid JSON. No article data was loaded.'); }
}

/** `photo` is a JPEG data URL shown to the model beside the input. The Claude command line reads text only. */
export async function readAIJSON(instructions: string, input: unknown, request: Request, photo?: string) {
  const provider = getAIProvider();
  if (!provider) return null;
  // Tracker batches read several articles in one call, so they need longer than a single article.
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(240000)]);
  if (provider === 'claude') {
    if (photo) throw new AIConnectionError('Photos need OpenAI, Lovable or Gemini.');
    // Slower than an API, so an article already being read is finished and kept even if the page stops waiting.
    return readClaudeJSON(instructions, input, AbortSignal.timeout(600000));
  }
  const message = photo
    ? { role: 'user' as const, content: [{ type: 'text' as const, text: JSON.stringify(input) }, { type: 'image' as const, image: photo.slice(photo.indexOf(',') + 1), mediaType: 'image/jpeg' }] }
    : { role: 'user' as const, content: JSON.stringify(input) };
  if (provider === 'gemini') {
    const apiKey = process.env['GEMINI_API_KEY'] || process.env['GOOGLE_GENERATIVE_AI_API_KEY'];
    if (!apiKey?.trim()) throw new AIConnectionError('Gemini needs GEMINI_API_KEY in the server .env file. Add it privately on your Mac and restart the app.');
    const { createGoogleGenerativeAI } = await import('@ai-sdk/google');
    const { APICallError, generateText, Output } = await import('ai');
    const google = createGoogleGenerativeAI({ apiKey });
    const modelId = process.env['MELODYLUST_AI_MODEL'] || 'gemini-3.8-flash';
    try {
      const { output } = await generateText({
        model: google(modelId),
        system: instructions,
        messages: [message],
        output: Output.json(),
        providerOptions: modelId === 'gemini-3.8-flash' ? { google: { thinkingConfig: { thinkingLevel: 'low' } } } : {},
        maxOutputTokens: 16384,
        maxRetries: 0,
        abortSignal: signal,
      });
      return output;
    } catch (failure) {
      if (signal.aborted) throw new AIConnectionError('Gemini took too long or the request was cancelled. Please try again.');
      if (APICallError.isInstance(failure)) {
        if (failure.statusCode === 401 || failure.statusCode === 403 || (failure.statusCode === 400 && /API.?key.*(?:invalid|not valid)|API_KEY_INVALID/i.test(failure.message))) throw new AIConnectionError('Gemini rejected the API key or its permissions. Check the key privately in Google AI Studio.');
        if (failure.statusCode === 402) throw new AIConnectionError('Gemini prepayment credits are depleted. Add credits or resolve project billing in Google AI Studio before retrying.');
        if (failure.statusCode === 429) throw new AIConnectionError('Gemini has reached its API quota or rate limit. Check your Google AI Studio quota and billing before retrying.');
        if (failure.statusCode === 404) throw new AIConnectionError('The configured Gemini model is unavailable. Check MELODYLUST_AI_MODEL in the server environment.');
      }
      throw new AIConnectionError('Gemini could not return valid JSON. No article data was loaded. Please try again.');
    }
  }
  const { createResponsesCall } = await import('./responses.server');
  const apiKey = process.env[provider === 'openai' ? 'OPENAI_API_KEY' : 'LOVABLE_API_KEY'];
  if (!apiKey) return null;
  const { result } = createResponsesCall(new Request(request.url, { signal }), {
    baseURL: provider === 'openai' ? 'https://api.openai.com/v1' : 'https://ai.gateway.lovable.dev/v1',
    apiKey,
    model: process.env['MELODYLUST_AI_MODEL'] || (provider === 'openai' ? 'gpt-6.1-terra' : 'openai/gpt-6-astra'),
  }, [message], instructions);
  return JSON.parse(await result.text) as unknown;
}
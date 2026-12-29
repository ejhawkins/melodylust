// Spotify's iFrame API: one off-screen embed that the Runway Songs controls drive. Listeners who
// aren't signed in to Spotify in this browser hear its 30-second previews; signed-in ones hear the track.

import { useCallback, useEffect, useRef, useState } from 'react';

type PlaybackUpdate = { data: { isPaused: boolean; isBuffering: boolean; duration: number; position: number } };
type EmbedController = {
  loadUri(uri: string): void;
  play(): void;
  togglePlay(): void;
  seek(seconds: number): void;
  destroy(): void;
  addListener(event: 'ready', listener: () => void): void;
  addListener(event: 'playback_update', listener: (update: PlaybackUpdate) => void): void;
};
type IFrameApi = {
  createController(element: HTMLElement, options: { uri: string; width: number | string; height: number }, ready: (controller: EmbedController) => void): void;
};

declare global {
  interface Window { onSpotifyIframeApiReady?: (api: IFrameApi) => void }
}

const API_URL = 'https://open.spotify.com/embed/iframe-api/v1';
let api: Promise<IFrameApi> | null = null;

/** Spotify calls one global when its script is ready, so every embed shares one load. */
function loadSpotifyApi() {
  api ??= new Promise<IFrameApi>((resolve, reject) => {
    window.onSpotifyIframeApiReady = resolve;
    const script = document.createElement('script');
    script.src = API_URL;
    script.async = true;
    script.onerror = () => { api = null; script.remove(); reject(new Error('The Spotify player didn’t load.')); };
    document.head.appendChild(script);
  });
  return api;
}

export type Playback = {
  paused: boolean;
  positionMs: number;
  durationMs: number;
  /** Play was pressed but Spotify never started, e.g. a browser that only lets the embed's own button start audio. */
  stalled: boolean;
  /** The Spotify script didn't load (offline or blocked). */
  failed: boolean;
  /** Asked to play, and Spotify hasn't yet said it is playing. Only kept for an `autoStart` embed. */
  starting: boolean;
  /** The song played out and nothing followed it. Only kept for an `autoStart` embed. */
  ended: boolean;
};
const STILL: Playback = { paused: true, positionMs: 0, durationMs: 0, stalled: false, failed: false, starting: false, ended: false };

const STALL_MS = 4000;
/** How long Spotify's script and player may take to arrive before a reader who pressed play is told. */
const ARRIVE_MS = 12000;
/** How long after a change of song Spotify may still report the one before it. */
const LATE_MS = 1500;

/** Mounts a Spotify embed in `host`, keeps it on `uri`, and reports its playback. `onEnded` runs when a track plays out.
 *  With `autoStart` the reader has already pressed play by the time a `uri` arrives, so each one starts as soon as Spotify
 *  can; the embed is then the room's visible player, as wide as its box. */
export function useSpotifyEmbed(uri: string | null, onEnded: () => void, { autoStart = false }: { autoStart?: boolean } = {}) {
  const host = useRef<HTMLDivElement>(null);
  const controller = useRef<EmbedController | null>(null);
  const loadedUri = useRef<string | null>(null);
  const wantedUri = useRef(uri);
  const wantsPlay = useRef(false);
  const last = useRef({ paused: true, positionMs: 0, ended: false });
  const duration = useRef(0);
  const endedRef = useRef(onEnded);
  const stallTimer = useRef<number | undefined>(undefined);
  const [playback, setPlayback] = useState<Playback>(STILL);
  const [attempt, setAttempt] = useState(0);
  /** The song just left, so a late report about it isn't taken for the new one. */
  const left = useRef<{ positionMs: number; durationMs: number; at: number } | null>(null);
  /** The song `playback` is about. Until it catches up with a change of song, the new one is only starting. */
  const [of, setOf] = useState<string | null>(null);

  /** Waits for Spotify to say it is playing, and says so if it doesn't. */
  const expectPlay = useCallback((ms: number) => {
    window.clearTimeout(stallTimer.current);
    stallTimer.current = window.setTimeout(() => setPlayback(current => (current.paused ? { ...current, stalled: true, starting: false } : current)), ms);
  }, []);

  useEffect(() => { endedRef.current = onEnded; wantedUri.current = uri; });

  // One embed for the page's life; track changes reuse it.
  const hasUri = uri !== null;
  useEffect(() => {
    const box = host.current;
    if (!box || !hasUri) return;
    if (autoStart) {
      wantsPlay.current = true;
      setOf(wantedUri.current);
      setPlayback({ ...STILL, starting: true });
      expectPlay(ARRIVE_MS);
    }
    const element = document.createElement('div');
    box.appendChild(element);
    let cancelled = false;
    loadSpotifyApi().then(spotify => {
      const first = wantedUri.current;
      if (cancelled || !first) return;
      spotify.createController(element, { uri: first, width: autoStart ? '100%' : 300, height: 80 }, embed => {
        if (cancelled) { embed.destroy(); return; }
        controller.current = embed;
        loadedUri.current = first;
        // The song may have changed while Spotify's player was being made.
        const wanted = wantedUri.current;
        if (wanted && wanted !== first) { loadedUri.current = wanted; embed.loadUri(wanted); }
        if (autoStart) embed.addListener('ready', () => {
          if (cancelled || !wantsPlay.current || !last.current.paused) return;
          embed.play();
          expectPlay(STALL_MS);
        });
        embed.addListener('playback_update', ({ data }) => {
          const old = left.current;
          if (old && Date.now() - old.at < LATE_MS && !data.isPaused && data.duration === old.durationMs && data.position >= old.positionMs && old.positionMs > 0) return;
          if (!data.isPaused) left.current = null;
          // A track that plays out reports position === duration and still says it's playing, so that's the end.
          const atEnd = data.duration > 0 && data.position >= data.duration;
          const finished = atEnd && !last.current.ended;
          last.current = { paused: data.isPaused, positionMs: data.position, ended: atEnd };
          duration.current = data.duration;
          if (!data.isPaused) window.clearTimeout(stallTimer.current);
          setPlayback(current => ({ ...current, paused: data.isPaused || (autoStart && atEnd), positionMs: data.position, durationMs: data.duration, stalled: current.stalled && data.isPaused, starting: current.starting && data.isPaused, ended: autoStart && atEnd }));
          if (finished) endedRef.current();
        });
      });
    }, () => { if (!cancelled) { window.clearTimeout(stallTimer.current); setPlayback(current => ({ ...current, failed: true, starting: false, stalled: false })); } });
    return () => {
      cancelled = true;
      window.clearTimeout(stallTimer.current);
      controller.current?.destroy();
      controller.current = null;
      loadedUri.current = null;
      if (autoStart) { wantsPlay.current = false; left.current = null; last.current = { paused: true, positionMs: 0, ended: false }; setPlayback(STILL); }
      box.replaceChildren();
    };
  }, [hasUri, autoStart, attempt, expectPlay]);

  useEffect(() => {
    setOf(uri);
    const embed = controller.current;
    if (!embed || !uri || loadedUri.current === uri) return;
    loadedUri.current = uri;
    if (autoStart) { wantsPlay.current = true; left.current = { positionMs: last.current.positionMs, durationMs: duration.current, at: Date.now() }; }
    last.current = { paused: true, positionMs: 0, ended: false };
    embed.loadUri(uri);
    if (wantsPlay.current) embed.play();
    if (autoStart) { setPlayback({ ...STILL, starting: true }); expectPlay(STALL_MS); }
    else setPlayback(current => ({ ...current, positionMs: 0, durationMs: 0 }));
  }, [uri, autoStart, expectPlay]);

  /** False when there's no embed to drive yet. */
  const toggle = useCallback(() => {
    const embed = controller.current;
    if (!embed) return false;
    const starting = last.current.paused;
    wantsPlay.current = starting;
    embed.togglePlay();
    window.clearTimeout(stallTimer.current);
    if (starting) expectPlay(STALL_MS);
    if (autoStart && starting) setPlayback(current => ({ ...current, starting: true, stalled: false }));
    return true;
  }, [autoStart, expectPlay]);

  /** Plays what is loaded: from the start if it had played out, otherwise from where it stopped. After a failure it asks
   *  Spotify again. A song that is already starting or playing is left alone. */
  const start = useCallback(() => {
    if (playback.failed) { setAttempt(n => n + 1); return; }
    if (playback.starting || !playback.paused) return;
    const embed = controller.current;
    wantsPlay.current = true;
    setPlayback(current => ({ ...current, starting: true, stalled: false, ended: false }));
    if (!embed) { expectPlay(ARRIVE_MS); return; }
    if (playback.ended) embed.seek(0);
    if (playback.ended || playback.positionMs === 0) embed.play(); else embed.togglePlay();
    expectPlay(STALL_MS);
  }, [playback.failed, playback.starting, playback.paused, playback.ended, playback.positionMs, expectPlay]);

  const restart = useCallback((play = false) => {
    const embed = controller.current;
    if (!embed) return;
    embed.seek(0);
    if (play) embed.play();
  }, []);

  /** Moves the playhead to `ms`; shown at once rather than on the embed's next update. */
  const seek = useCallback((ms: number) => {
    const embed = controller.current;
    if (!embed) return;
    embed.seek(ms / 1000);
    last.current = { ...last.current, positionMs: ms };
    setPlayback(current => ({ ...current, positionMs: ms }));
  }, []);

  const shown = autoStart && of !== uri ? { ...STILL, starting: uri !== null } : playback;
  return { host, playback: shown, toggle, start, restart, seek };
}

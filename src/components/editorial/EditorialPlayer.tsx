// The editorial home's one player: a hidden Spotify embed (src/lib/spotify-embed.ts) that the utility rail, the
// needle drop, the track feed and the dock all drive. Acid lime appears only while it is actually playing.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ExternalLink, Pause, Play, SkipForward } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSpotifyEmbed } from "@/lib/spotify-embed";
import { clock, homeQueue, spotifyUri, type HomeTrack } from "@/lib/editorial-home";

type PlayerState = {
  queue: HomeTrack[];
  index: number;
  track: HomeTrack;
  /** The list that has the player in place of the runway queue: an era from Runway Radio or the reader's own songs. */
  era: readonly HomeTrack[] | null;
  playing: boolean;
  positionMs: number;
  durationMs: number;
  /** Spotify didn't start (a browser that only lets the embed's own button play) or didn't load: offer the link. */
  blocked: boolean;
  /** Plays the queue's `i`th track, or pauses/resumes it when it's already loaded. */
  play: (i: number) => void;
  /** Plays an era's records from the first, or pauses/resumes them when they're already loaded. */
  playEra: (tracks: readonly HomeTrack[]) => void;
  /** Plays another list, such as the reader's saved songs, from its `at`th track. */
  playList: (tracks: readonly HomeTrack[], at: number) => void;
  toggle: () => void;
  next: () => void;
  seek: (ms: number) => void;
};

const PlayerContext = createContext<PlayerState | null>(null);

export function usePlayer() {
  const player = useContext(PlayerContext);
  if (!player) throw new Error("usePlayer needs <EditorialPlayer>");
  return player;
}

/** The player where there is one: Style Notes are also drawn on pages without it. */
export const usePlayerIfAny = () => useContext(PlayerContext);

/** What the Want List needs of a player. The Listening Room has its own player bar and lends it through ListPlayerContext;
 *  on the Editorial Home it is this page's player. Null on a page with neither. */
export type ListPlayer = Pick<PlayerState, "track" | "playing" | "positionMs" | "toggle" | "playList">;
export const ListPlayerContext = createContext<ListPlayer | null>(null);
export function useListPlayer(): ListPlayer | null {
  const lent = useContext(ListPlayerContext), own = useContext(PlayerContext);
  return lent ?? own;
}

/** The player as the runway queue's own controls see it: silent while Runway Radio or My Songs has the player, so a
 *  sleeve or a row never says it's playing somebody else's record. */
export function useRunwayPlayer(): PlayerState {
  const player = usePlayer();
  return player.era ? { ...player, track: player.queue[player.index]!, playing: false, positionMs: 0, durationMs: 0, blocked: false } : player;
}

/** `queue`: the page's own records, when they aren't the home page's. It is read once, when the player mounts. */
export function EditorialPlayer({ children, queue: own }: { children: ReactNode; queue?: HomeTrack[] }) {
  const [queue] = useState(() => own ?? homeQueue());
  const [index, setIndex] = useState(0);
  const [era, setEra] = useState<{ tracks: readonly HomeTrack[]; at: number } | null>(null);
  const track = era?.tracks[era.at] ?? queue[index] ?? queue[0]!;
  const uri = spotifyUri(track.link);
  const inEra = era !== null;
  const advance = useCallback(() => {
    if (inEra) setEra(e => e && { ...e, at: (e.at + 1) % e.tracks.length });
    else setIndex(i => (i + 1) % queue.length);
  }, [inEra, queue.length]);
  const embed = useSpotifyEmbed(uri, advance);
  const { paused, positionMs, durationMs, stalled, failed } = embed.playback;
  // A track picked while paused starts once the embed has loaded it (the embed's own effect runs first).
  const startPending = useRef(false);
  useEffect(() => {
    if (!startPending.current) return;
    startPending.current = false;
    if (embed.playback.paused) embed.toggle();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uri]);

  const openSpotify = useCallback((t: HomeTrack) => window.open(t.link, "_blank", "noopener,noreferrer"), []);
  const toggle = useCallback(() => {
    if (!embed.toggle() && failed) openSpotify(track);
  }, [embed, failed, openSpotify, track]);
  /** Swaps the loaded track for `t` and plays it; `put` is what loads it. */
  const swap = useCallback((t: HomeTrack | undefined, put: () => void) => {
    if (!t) return;
    if (failed) { openSpotify(t); return; }
    startPending.current = paused;
    put();
  }, [failed, openSpotify, paused]);
  const play = useCallback((i: number) => {
    if (!inEra && i === index) { toggle(); return; }
    swap(queue[i], () => { setEra(null); setIndex(i); });
  }, [inEra, index, toggle, swap, queue]);
  const playEra = useCallback((tracks: readonly HomeTrack[]) => {
    if (era?.tracks === tracks) { toggle(); return; }
    swap(tracks[0], () => setEra({ tracks, at: 0 }));
  }, [era, toggle, swap]);
  const playList = useCallback((tracks: readonly HomeTrack[], at: number) => {
    const t = tracks[at];
    // The same record from another list is already loaded: keep it, and only start it if it was stopped.
    if (t && spotifyUri(t.link) === uri) { setEra({ tracks, at }); if (paused) toggle(); return; }
    swap(t, () => setEra({ tracks, at }));
  }, [uri, paused, toggle, swap]);
  const next = () => {
    if (!era) { play((index + 1) % queue.length); return; }
    const at = (era.at + 1) % era.tracks.length;
    if (at === era.at) toggle(); else swap(era.tracks[at], () => setEra({ ...era, at }));
  };

  const value: PlayerState = {
    queue, index, track, era: era?.tracks ?? null, playing: !paused, positionMs, durationMs, blocked: stalled || failed,
    play, playEra, playList, toggle, next, seek: embed.seek,
  };
  return <PlayerContext.Provider value={value}>
    {children}
    <div ref={embed.host} aria-hidden="true" inert className="pointer-events-none fixed bottom-0 left-0 size-px overflow-hidden opacity-0" />
  </PlayerContext.Provider>;
}

/** Three acid-lime bars that dance while sound plays and lie flat when it doesn't. */
export function Waveform({ playing, bars = 3, className = "" }: { playing: boolean; bars?: number; className?: string }) {
  return <span className={`eh-wave ${className}`} data-playing={playing} aria-hidden="true">
    {Array.from({ length: bars }, (_, i) => <span key={i} style={{ animationDelay: `${(i * 137) % 420}ms` }} />)}
  </span>;
}

/** True once the page's top area (everything down to the record stack) has scrolled off the top. The observer's root runs
 *  far below the fold, so the stack only stops intersecting by leaving upward, even on a jump straight past it. */
export function usePastTop() {
  const [past, setPast] = useState(false);
  useEffect(() => {
    const top = document.querySelector(".eh-stack");
    if (!top || typeof IntersectionObserver === "undefined") { setPast(true); return; }
    const io = new IntersectionObserver(([entry]) => { if (entry) setPast(!entry.isIntersecting); }, { rootMargin: "0px 0px 1000000px 0px" });
    io.observe(top);
    return () => io.disconnect();
  }, []);
  return past;
}

/** The global dock: 56px on phones, 64px from tablets up, hairline progress with a lime head across its top edge.
 *  It waits below the page until the top area, which has its own play button, is scrolled past. */
export function PlayerDock() {
  const { track, playing, positionMs, durationMs, blocked, toggle, next, seek } = usePlayer();
  const past = usePastTop();
  const share = durationMs > 0 ? Math.min(1, positionMs / durationMs) : 0;
  const scrub = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (durationMs <= 0) return;
    const step = e.key === "ArrowRight" ? 5000 : e.key === "ArrowLeft" ? -5000 : 0;
    if (!step) return;
    e.preventDefault();
    seek(Math.max(0, Math.min(durationMs, positionMs + step)));
  };
  const click = (e: React.MouseEvent<HTMLDivElement>) => {
    if (durationMs <= 0) return;
    const box = e.currentTarget.getBoundingClientRect();
    seek(((e.clientX - box.left) / box.width) * durationMs);
  };
  return <aside className="eh-dock" aria-label="Player" data-playing={playing} data-shown={past} inert={!past}>
    <div className="eh-dock-progress" role="slider" tabIndex={0} aria-label="Playback position" aria-valuemin={0}
      aria-valuemax={Math.round(durationMs / 1000)} aria-valuenow={Math.round(positionMs / 1000)}
      aria-valuetext={`${clock(positionMs)} of ${clock(durationMs)}`} onKeyDown={scrub} onClick={click}>
      <span className="eh-dock-fill" style={{ transform: `scaleX(${share})` }} />
      <span className="eh-dock-head" style={{ left: `${share * 100}%` }} />
    </div>
    <Button variant="edDockPlay" size="roundMd" className="size-11" aria-label={playing ? `Pause ${track.title}` : `Play ${track.title}`} onClick={toggle}>
      {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
    </Button>
    <div className="eh-dock-meta">
      <span className="eh-dock-kicker"><Waveform playing={playing} />{playing ? "Now playing" : positionMs > 0 ? "Paused" : <span className="eh-dock-upnext"><span className="eh-dock-up">Up</span> <span className="eh-dock-next">next</span></span>}<span className="eh-dock-house">· {track.house}</span></span>
      <span className="eh-dock-title"><b>{track.title}</b> — {track.artist}</span>
    </div>
    <span className="eh-dock-clock" aria-hidden="true">{clock(positionMs)} / {clock(durationMs)}</span>
    {blocked
      ? <a className="eh-dock-link" href={track.link} target="_blank" rel="noopener noreferrer">Spotify <ExternalLink aria-hidden /></a>
      : <Button variant="edDockIcon" size="roundMd" className="size-11" aria-label="Next track" onClick={next}><SkipForward aria-hidden /></Button>}
  </aside>;
}

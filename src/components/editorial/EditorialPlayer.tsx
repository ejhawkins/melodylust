// The editorial home's one player: a hidden Spotify embed (src/lib/spotify-embed.ts) that the utility rail, the
// needle drop, the track feed and the dock all drive. Acid lime appears only while it is actually playing.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ExternalLink, Pause, Play, SkipForward } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSpotifyEmbed } from "@/lib/spotify-embed";
import { clock, homeQueue, spotifyUri, type HomeTrack } from "@/lib/editorial-home";

type PlayerState = {
  queue: HomeTrack[];
  index: number;
  track: HomeTrack;
  playing: boolean;
  positionMs: number;
  durationMs: number;
  /** Spotify didn't start (a browser that only lets the embed's own button play) or didn't load: offer the link. */
  blocked: boolean;
  /** Plays the queue's `i`th track, or pauses/resumes it when it's already loaded. */
  play: (i: number) => void;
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

export function EditorialPlayer({ children }: { children: ReactNode }) {
  const queue = useMemo(() => homeQueue(), []);
  const [index, setIndex] = useState(0);
  const track = queue[index] ?? queue[0]!;
  const uri = spotifyUri(track.link);
  const advance = useCallback(() => setIndex(i => (i + 1) % queue.length), [queue.length]);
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
  const play = useCallback((i: number) => {
    if (i === index) { toggle(); return; }
    if (failed) { const t = queue[i]; if (t) openSpotify(t); return; }
    startPending.current = paused;
    setIndex(i);
  }, [index, toggle, failed, queue, openSpotify, paused]);

  const value: PlayerState = {
    queue, index, track, playing: !paused, positionMs, durationMs, blocked: stalled || failed,
    play, toggle, next: () => play((index + 1) % queue.length), seek: embed.seek,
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

/** The global dock: 56px on phones, 64px from tablets up, hairline progress with a lime head across its top edge. */
export function PlayerDock() {
  const { track, playing, positionMs, durationMs, blocked, toggle, next, seek } = usePlayer();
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
  return <aside className="eh-dock" aria-label="Player" data-playing={playing}>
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

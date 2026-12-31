import { useEffect, useId, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowUpRight, ChevronRight, LoaderCircle, Pause, Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { announcement, flowStrip, nowPlayingLine, rowStatus, type FlowAct, type FlowPlaylist, type SoundPhase } from "@/lib/playlist-flow";

const ICON = { listen: Play, pause: Pause, resume: Play, retry: RotateCcw } as const;
/** How many letters a title's longest word has, so its size can leave that word whole. */
const longestWord = (title: string) => Math.max(...title.split(/[\s-]+/).map(word => [...word].length));
const count = (n: number) => `${n} ${n === 1 ? "song" : "songs"}`;

/** The Playlists tab's contents page: choose a playlist, then press Listen. Choosing never makes a sound; the strip under the
 *  list works the room's own player and says only what that player reports. */
export function ListenKinetic({ playlists, chosen, onChoose, current, song, phase, silent = false, link, onAct, onSound, children }: {
  playlists: readonly FlowPlaylist[];
  chosen: string | null;
  onChoose: (id: string) => void;
  /** The playlist in the player, or null when it holds something else or nothing. */
  current: string | null;
  /** The song in the player, by name. */
  song: string;
  phase: SoundPhase;
  /** An in-app browser with its sound off. */
  silent?: boolean;
  /** Where the chosen playlist's song opens in Spotify, or null when it has none. */
  link: string | null;
  onAct: (act: FlowAct["kind"], id: string) => void;
  /** Turns sound on in an in-app browser. */
  onSound?: () => void;
  /** What comes after the strip: the search for a show. */
  children?: ReactNode;
}) {
  const id = useId();
  const picked = playlists.find(p => p.id === chosen);
  const inPlayer = playlists.find(p => p.id === current);
  const rows = playlists.filter(p => !p.station);
  const strip = flowStrip(picked, current, phase, silent);
  const also = nowPlayingLine(picked?.id ?? null, inPlayer, song, phase);
  // Said once per change: moving from one song to the next in a playlist passes through "starting" and back in silence.
  const news = announcement(inPlayer?.title ?? song, phase);
  const [said, setSaid] = useState("");
  useEffect(() => {
    if (news) setSaid(news);
    else if (phase === "starting") setSaid(s => (s.startsWith("Playing") ? s : "")); // so a second failure is heard too
  }, [news, phase]);
  const { act } = strip, Icon = act ? ICON[act.kind] : LoaderCircle;

  return (
    <section className="kp" aria-labelledby={`${id}-h`} data-state={strip.state}>
      <h2 id={`${id}-h`} className="kp-title">Choose your soundtrack.</h2>
      <p className="kp-intro">Select a playlist. Then listen.</p>
      <p className="sr-only" role="status">{said}</p>
      {rows.length === 0 ? <p className="kp-empty">No playlists available yet.</p> : <>
        <div className="kp-list" role="radiogroup" aria-label="Playlists" data-chosen={rows.some(p => p.id === chosen)}>
          {rows.map((p, i) => {
            const key = `${id}-${i}`, status = rowStatus(p.id, chosen, current, phase);
            return (
              <label key={p.id} className="kp-row" data-chosen={p.id === chosen} data-live={status === "Playing"}>
                <input type="radio" className="kp-radio" name={`${id}-playlist`} value={p.id} checked={p.id === chosen} onChange={() => onChoose(p.id)} aria-labelledby={`${key}-t`} aria-describedby={`${key}-s`} />
                <span className="kp-text">
                  {/* Both cuts sit in one cell, so the row already has room for the larger italic it turns into. */}
                  <span className="kp-name" style={{ "--kp-word": longestWord(p.title) } as CSSProperties}><span id={`${key}-t`} className="kp-upright">{p.title}</span><span className="kp-italic" aria-hidden>{p.title}</span></span>
                  <span id={`${key}-s`} className="kp-status" data-on={status !== null}>{status ?? (p.songs ? count(p.songs) : "Nothing to play yet")}</span>
                </span>
                <ChevronRight className="kp-chevron" aria-hidden />
              </label>
            );
          })}
        </div>
        <div className="kp-strip">
          {also && <p className="kp-also">{also}</p>}
          <div className="kp-strip-text">
            {strip.title && <p className="kp-strip-title">{strip.title}</p>}
            <p className="kp-strip-status" data-plain={strip.state === "error" || strip.state === "unavailable"}>{strip.status}</p>
          </div>
          <div className="kp-acts">
            {/* One button from Listen to Starting to Pause, so it keeps the keyboard's focus; it does nothing while a song starts. */}
            {picked && (act || strip.state === "loading") && (
              <Button variant="listenLime" size="bar" className="kp-act" aria-disabled={act ? undefined : true} onClick={() => { if (act) onAct(act.kind, picked.id); }}><Icon aria-hidden />{act?.label ?? "Starting…"}</Button>
            )}
            {silent && onSound && strip.state === "unavailable" && strip.elsewhere && <Button variant="listenLime" size="bar" className="kp-act" onClick={onSound}><Play aria-hidden />Play here instead</Button>}
            {strip.elsewhere && link && <a className="kp-elsewhere" href={link} target="_blank" rel="noopener noreferrer">Open in Spotify<ArrowUpRight aria-hidden /></a>}
          </div>
        </div>
      </>}
      {children}
    </section>
  );
}

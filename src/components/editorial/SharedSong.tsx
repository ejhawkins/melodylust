// A song someone sent you: its cover sets the colour, the house it was heard at stands behind it, and the reading sits
// underneath. A shared Want List opens here too, with its playlist and clothes first. At the foot the logo is the record, crossed by a needle as the song plays. Lime means sound, or saved.
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, Pause, Play } from "lucide-react";
import { SpotifyFrame } from "@/components/SpotifyFrame";
import { Button } from "@/components/ui/button";
import { clock } from "@/lib/editorial-home";
import { countList, PREVIEW, type SharedItem } from "@/lib/shared-list";
import { setSoundChoice, useSilentMode } from "@/lib/silent-mode";
import { elsewhere, halves, heardAt, inkFrom, moreRunway, PICKED_INK, PLAIN_INK, posterName, roughEms, runwaySong, sleeveLines, wornWith, type SharedSong as Song, type SongInk } from "@/lib/song-page";
import { useSpotifyEmbed } from "@/lib/spotify-embed";
import { addWish, removeWish, useWishlist } from "@/lib/wishlist";
import { OutfitRail } from "./DeskType";

/** Half Hammer, half XXX. */
export function Halves({ name }: { name: string }) {
  const { first, rest, apart } = halves(name);
  return <span className="sg-halves"><b>{first}</b>{apart && " "}<b>{rest}</b></span>;
}

/** The same, sized to the width it sits in. The type is measured once its fonts are in, and CSS does the rest. */
function useEms(name: string) {
  const ref = useRef<HTMLElement>(null);
  const [ems, setEms] = useState<{ name: string; ems: number } | null>(null);
  useEffect(() => {
    let gone = false;
    const measure = () => {
      const word = ref.current?.querySelector<HTMLElement>(".sg-halves");
      if (gone || !word) return;
      const size = parseFloat(getComputedStyle(word).fontSize), width = word.getBoundingClientRect().width;
      if (size > 0 && width > 0) setEms({ name, ems: width / size });
    };
    measure();
    void document.fonts?.ready.then(measure);
    return () => { gone = true; };
  }, [name]);
  return [ref, { "--ems": ems?.name === name ? ems.ems : roughEms(name) } as CSSProperties] as const;
}

export function Word({ word }: { word: string }) {
  const [ref, style] = useEms(word);
  return <h3 ref={ref as React.RefObject<HTMLHeadingElement>} className="sg-word" style={style} aria-label={word}><Halves name={word} /></h3>;
}

/** One line of a sleeve made of type. */
function SleeveLine({ line }: { line: string }) {
  const [ref, style] = useEms(line);
  return <span ref={ref as React.RefObject<HTMLSpanElement>} className="sg-line" style={style}><Halves name={line} /></span>;
}

/** The page's colours: picked by eye, or read from the cover once it loads. */
function useInk(id: string, art: string | null): SongInk {
  const [read, setRead] = useState<{ id: string; ink: SongInk } | null>(null);
  useEffect(() => {
    if (PICKED_INK[id] || !art) return;
    let gone = false;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (gone) return;
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 24;
      const pen = canvas.getContext("2d");
      if (!pen) return;
      try { pen.drawImage(img, 0, 0, 24, 24); setRead({ id, ink: inkFrom(pen.getImageData(0, 0, 24, 24).data) }); } catch { /* the plain colours stand */ }
    };
    img.src = art;
    return () => { gone = true; };
  }, [id, art]);
  return PICKED_INK[id] ?? (read?.id === id ? read.ink : PLAIN_INK);
}

const nothing = () => {};

/** One song on the shared Spotify embed. A press before the embed is ready is kept and played when it is. `picked` counts the
 *  songs chosen from a playlist: each one plays as it arrives. */
function useSong(song: Song, picked: number) {
  const silent = useSilentMode();
  const { host, playback, toggle, restart, seek } = useSpotifyEmbed(silent || !song.id ? null : `spotify:track:${song.id}`, nothing);
  const { paused, positionMs, durationMs, stalled, failed } = playback;
  const [asked, setAsked] = useState(false);     // pressed, but there's no embed to press yet
  const [starting, setStarting] = useState(false); // pressed, and Spotify hasn't made a sound yet
  const over = durationMs > 0 && positionMs >= durationMs;
  const playing = !paused && durationMs > 0 && !over;

  useEffect(() => { if (playing || stalled || failed) { setStarting(false); setAsked(false); } }, [playing, stalled, failed]);
  useEffect(() => {
    if (!asked) return;
    const again = window.setInterval(() => { if (toggle()) { setAsked(false); setStarting(true); } }, 250);
    return () => window.clearInterval(again);
  }, [asked, toggle]);

  const was = useRef(song.id);
  useEffect(() => {
    const same = was.current === song.id;
    was.current = song.id;
    if (!picked || (same && playing)) return;
    if (same && over) { restart(true); return; }
    if (silent) { setSoundChoice("sound"); setAsked(true); }
    else if (playing || over) setStarting(true); // the embed carries on into the new song by itself
    else if (toggle()) setStarting(true);
    else setAsked(true);
  }, [picked]);

  const press = useCallback(() => {
    if (failed) { window.open(song.url, "_blank", "noopener,noreferrer"); return; }
    if (silent) { setSoundChoice("sound"); setAsked(true); return; }
    if (over) { restart(true); return; }
    if (!toggle()) setAsked(true);
    else if (!playing) setStarting(true);
  }, [failed, silent, over, playing, restart, song.url, toggle]);

  return { host, silent, playing, waiting: !playing && (asked || starting || (!paused && durationMs === 0)), stalled, failed, positionMs, durationMs, press, seek };
}

/** Copies the older way, for pages without a secure address (a phone on the local network). */
function copyByHand(text: string) {
  const focused = document.activeElement as HTMLElement | null;
  const field = Object.assign(document.createElement("textarea"), { value: text, readOnly: true });
  field.style.cssText = "position:fixed;top:0;opacity:0";
  document.body.append(field);
  field.select();
  try { return document.execCommand("copy"); } catch { return false; } finally { field.remove(); focused?.focus({ preventScroll: true }); }
}

/** A shared Want List on this page: everything in it, its own sections, and how many songs have been picked from it so far. */
export type SongList = { items: readonly SharedItem[]; picked: number; children: ReactNode };

export function SharedSong({ song: given, list }: { song: Song | null; list?: SongList }) {
  const clothes = list?.items.filter(i => i.kind === "piece") ?? [];
  const song: Song = given ?? { id: "", title: countList(list?.items ?? []), artist: "From a Want List", art: null, url: "" }; // clothes on their own
  const runway = runwaySong(song.id);
  const heard = runway && heardAt(runway);
  const worn = wornWith(song.id);
  const poster = (given && posterName(song.artist, runway?.house)) || "Want List"; // an artist typed in alone is already the title
  const [record, ems] = useEms(poster);
  const ink = useInk(song.id, song.art);
  const player = useSong(song, list?.picked ?? 0);
  const { playing, waiting, positionMs, durationMs } = player;

  const [drag, setDrag] = useState<number | null>(null); // where the finger holds the line, in ms
  const at = drag ?? Math.min(positionMs, durationMs || positionMs);
  const share = durationMs > 0 ? (at / durationMs) * 100 : 0;
  const drop = () => { if (drag !== null) { player.seek(drag); setDrag(null); } };

  const caption = `${song.title} — ${song.artist}`;
  const saved = useWishlist().find(w => w.kind === "song" && w.link === song.url);
  const [tip, setTip] = useState("");
  useEffect(() => {
    if (!tip) return;
    const hush = window.setTimeout(() => setTip(""), 3200);
    return () => window.clearTimeout(hush);
  }, [tip]);
  useEffect(() => { if (player.stalled) setTip("Spotify is slow to start. You can also press play in its own box."); }, [player.stalled]);
  useEffect(() => { if (player.failed) setTip("Spotify didn’t load here. Play opens it there."); }, [player.failed]);

  const wishes = useWishlist();
  const missing = list?.items.filter(i => !wishes.some(w => w.kind === i.kind && w.name === i.name)) ?? [];
  const kept = list ? !missing.length : !!saved;

  const save = () => {
    // A list is only ever added to: taking it all off again could empty the reader's own.
    if (list) setTip(!missing.length ? "It’s all on your Want List" : missing.map(i => addWish({ ...i, note: "" })).every(Boolean) ? "Saved to your Want List" : "Couldn’t save it all on this device");
    else if (saved) removeWish(saved.id);
    else setTip(addWish({ kind: "song", name: caption, detail: "", link: song.url, note: "" }) ? "Saved to your Want List" : "Couldn’t save it on this device");
  };
  const send = async () => {
    const url = list ? window.location.href : `${window.location.origin}/song/${song.id}`;
    if (navigator.share) {
      try { await navigator.share({ title: list ? "From a Want List" : `${song.title} by ${song.artist}`, ...(list ? { text: `${countList(list.items)}, from Melodylust` } : runway ? { text: `Heard at ${runway.house}, ${runway.show}` } : {}), url }); return; }
      catch (e) { if ((e as Error).name === "AbortError") return; }
    }
    try { await navigator.clipboard.writeText(url); setTip("Link copied"); }
    catch { setTip(copyByHand(url) ? "Link copied" : `Copy this link: ${url}`); }
  };

  // The bar takes over the play button once the big one has scrolled off the top.
  const big = useRef<HTMLButtonElement>(null);
  const [past, setPast] = useState(false);
  useEffect(() => {
    if (!big.current || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => { if (entry) setPast(!entry.isIntersecting && entry.boundingClientRect.top < 0); });
    io.observe(big.current);
    return () => io.disconnect();
  }, []);

  // Inside the Share window this page is only being looked at, so the bar and the links rest.
  const [preview, setPreview] = useState(false);
  useEffect(() => { setPreview(window.name === PREVIEW); }, []);

  const icon = playing ? <Pause aria-hidden /> : <Play aria-hidden />;
  const label = playing ? `Pause ${song.title}` : `Play ${song.title}`;

  return <main className="sg" data-playing={playing} data-waiting={waiting} data-held={drag !== null} data-preview={preview} style={{ "--ground": ink.ground, "--tint": ink.tint, "--p": share } as CSSProperties}>
    <section ref={record} className="sg-record" style={ems} aria-label={given ? "The song" : "The list"}>
      <p className="sg-house" aria-hidden={!runway}><Halves name={poster} /></p>
      {given ? <div className="sg-sleeve">
        <span className="sg-disc" aria-hidden><i /></span>
        {song.art ? <img src={song.art} alt={song.artist ? `Album art for ${song.title} by ${song.artist}` : `Album art for ${song.of ?? song.title}`} width={640} height={640} />
          : <span className="sg-blank" aria-hidden style={{ "--lines": sleeveLines(song.title).length } as CSSProperties}>{sleeveLines(song.title).map((line, i) => <SleeveLine key={`${line}${i}`} line={line} />)}</span>}
      </div> : <div className="sg-hang"><OutfitRail pieces={clothes} /></div>}
      <div className="sg-foot">
        <h1 className="sg-title">{song.title}</h1>
        {song.artist && <p className="sg-caps">{song.artist}</p>}
        {song.id ? <div className="sg-deck">
          <div>
            <input type="range" className="sg-seek" min={0} max={durationMs || 1} step={100} value={at} disabled={!durationMs} aria-label="Move through the song"
              aria-valuetext={durationMs ? `${clock(at)} of ${clock(durationMs)}` : "Not playing yet"}
              onChange={e => setDrag(Number(e.target.value))} onPointerUp={drop} onKeyUp={drop} onBlur={drop} />
            <div className="sg-time"><span>{clock(at)}</span><span>{waiting ? "Loading" : durationMs ? clock(durationMs) : ""}</span></div>
          </div>
          <Button ref={big} variant="edDisc" size="round" className="sg-play" aria-label={label} onClick={player.press}>{icon}</Button>
        </div> : given && <a className="sg-find" href={song.apple ?? song.url} target="_blank" rel="noopener noreferrer">{song.apple ? "Hear it on Apple Music" : "Find it on Spotify"} <ArrowUpRight aria-hidden /></a>}
        {!song.id ? null : player.silent
          ? <SpotifyFrame title={`${song.title} on Spotify`} src={`https://open.spotify.com/embed/track/${song.id}`} />
          : <div ref={player.host} className="sg-spotify" data-shown={player.stalled} aria-hidden={!player.stalled} inert={!player.stalled} />}
      </div>
    </section>

    <div className="sg-read">
      <div className="sg-sheet">
        {list?.children}
        {runway && heard && <section aria-labelledby="sg-heard">
          <h2 id="sg-heard" className="sg-head"><em>Heard at</em> <Halves name={runway.house} /></h2>
          <p className="sg-caps sg-show">{runway.show}</p>
          <p className="sg-lead">{heard.lead}</p>
          {heard.version && <p className="sg-note">{heard.version}</p>}
          {heard.more.length > 0 && <details key={song.id} className="sg-more"><summary>Keep reading</summary>{heard.more.map(p => <p key={p.slice(0, 40)}>{p}</p>)}</details>}
        </section>}
        {!list && worn.length > 0 && <section className="sg-wear" aria-labelledby="sg-wear">
          <h2 id="sg-wear" className="sg-head"><em>Wear</em> <Halves name="the sound" /></h2>
          <ul className="sg-rail" tabIndex={0} aria-label="What the show wore">{worn.map(w => <li key={w.word}><Word word={w.word} /><p>{w.caption}</p></li>)}</ul>
        </section>}
        {given && <section aria-labelledby="sg-else">
          <h2 id="sg-else" className="sg-head"><em>Listen</em> <Halves name="elsewhere" /></h2>
          <ul className="sg-rows">{elsewhere(song).map(s => <li key={s.name}><a href={s.url} target="_blank" rel="noopener noreferrer"><span><b className="sg-serif">{s.name}</b><small>{s.does}</small></span><ArrowUpRight aria-hidden /></a></li>)}</ul>
          {song.id && <p className="sg-note">Not signed in to Spotify? You’ll hear a 30-second preview here.</p>}
        </section>}
        {!list && <section aria-labelledby="sg-next">
          <h2 id="sg-next" className="sg-head"><em>More</em> <Halves name="runway" /></h2>
          <ul className="sg-rows">{moreRunway(song.id).map(m => <li key={m.id}><Link to="/song/$id" params={{ id: m.id }}>
            {m.art && <img src={m.art} alt="" width={68} height={68} loading="lazy" />}
            <span><b className="sg-hammer">{m.house}</b> <span className="sg-serif">{m.title}</span></span><ArrowRight aria-hidden />
          </Link></li>)}</ul>
        </section>}
      </div>
      <footer className="sg-finale"><Link to="/home" aria-label="Open Melody Lust">
        <span className="sg-groove" aria-hidden>
          <span className="sg-logo">MELODYLUST</span><span className="sg-logo" data-done>MELODYLUST</span>
          <span className="sg-arm"><svg>
            <g transform="rotate(-9)">
              <path className="sg-arm-metal" d="M92-51 2000-51 2000-44 92-44z" /><path className="sg-arm-tint" d="M78-55h22v15H78z" />
              <path className="sg-arm-metal" d="M9-53H80v11H11C5-42 5-54-1-63l4-3C7-60 6-53 9-53z" />
              <path className="sg-arm-body" d="M16-42H64l-5 25H24z" /><path className="sg-arm-tint" d="M18.6-33H62.2l-1 5H20.2z" />
              <path className="sg-arm-metal" d="M34-17 6-7 4-10 26-19z" />
            </g>
            <path className="sg-arm-tip" d="M0 0-1-12 7-12z" />
          </svg></span>
        </span>
        <span className="sg-enter" aria-hidden>Open the magazine <ArrowRight /></span>
      </Link></footer>
    </div>

    <div className="sg-bar" data-past={past}>
      {song.id && <Button variant="edDisc" size="round" className="sg-mini" aria-label={label} onClick={player.press}>{icon}</Button>}
      <span className="sg-now" aria-hidden>{song.title}</span>
      <Button variant="edAct" size="round" className="sg-act" aria-pressed={kept} aria-label={list ? (kept ? "This list is on your Want List" : "Save this list to your Want List") : saved ? `Remove ${song.title} from your Want List` : `Save ${song.title} to your Want List`} onClick={save}>{kept ? "Saved" : "Save"}</Button>
      <Button variant="edActSolid" size="round" className="sg-act" onClick={() => void send()}><em>Share</em> this</Button>
      <span className="sg-tip" role="status" data-on={!!tip}>{tip}</span>
    </div>
  </main>;
}

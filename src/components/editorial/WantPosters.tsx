// The Want List, fashion then music: each saved item is one full-width line of type, and the picked line stands tall while the
// rest make room. Fashion is Juana (the describing words light, the product bold); a song opens in Hammer and finishes in
// Condensed XXX. Under the fashion poster, the same pieces as squares: the name moving the way the product does, and a small
// description. Type only, no photos. It reads and writes the same device-only list as the rest of the page. A song is found
// and saved in the Add a song sheet, then stands here like anything else, and the page's own player plays it.
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AddSongSheet } from "@/components/StudioAddSong";
import { NoticeLine, type Notice } from "@/components/StudioParts";
import { listNames, PlaylistSheet } from "@/components/StudioPlaylistSheet";
import { songQueue, songSound, type SongSound } from "@/lib/editorial-home";
import type { SAMPLE_WISH } from "@/lib/featured-note";
import { playable, playlistsWith, setInPlaylists, useStudio } from "@/lib/studio";
import { noteOnList, takeOffList, type WantItem } from "@/lib/want-songs";
import { posterLines, type PosterLine } from "@/lib/want-posters";
import { addWish, type WishItem } from "@/lib/wishlist";
import { usePlayerIfAny } from "./EditorialPlayer";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
const nn = (n: number) => String(n).padStart(2, "0");
const at = (i: number) => ({ "--i": i }) as CSSProperties;
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
/** The poster holds the latest pieces; the rest are one tap away. */
const SHOWN = 8;
const FULL: Notice = { tone: "problem", text: "This browser wouldn’t keep that. Nothing has changed." };

const COPY = {
  piece: { first: "Want", lead: "I want", one: "piece, so far", many: "pieces, so far", tip: "Tap a piece", hints: ["a silver boot", "that Prada skirt", "one good coat"], ask: "What do you want?", blank: "A piece you want to find.", go: "Add", thought: "Size, colour, a thought…" },
  song: { first: "Play", lead: "I want to hear", one: "song, on repeat", many: "songs, on repeat", tip: "Tap a song", hints: ["a song", "an artist", "a Spotify link"], ask: "What do you want to hear?", blank: "A song you want to hear.", go: "Find", thought: "Where you heard it, a thought…" },
} as const;

/** The element's width, and whether its fonts are in: type is measured again whenever either changes. */
function useMeasure(ref: RefObject<HTMLElement | null>) {
  const [width, setWidth] = useState(0);
  const [fonts, setFonts] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => setWidth(el.clientWidth);
    read();
    const watch = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(read);
    watch?.observe(el);
    let live = true;
    const ready = () => { if (live) setFonts(true); };
    if (!document.fonts) ready();
    else {
      const face = (name: string) => getComputedStyle(el).getPropertyValue(name).trim() || "serif";
      Promise.all([`300 20px ${face("--font-juana")}`, `700 20px ${face("--font-juana")}`, `20px ${face("--font-hammer")}`, `20px ${face("--font-hammer-xxx")}`].map(font => document.fonts.load(font))).then(ready, ready);
    }
    return () => { live = false; watch?.disconnect(); };
  }, [ref]);
  return `${width}-${fonts}`;
}

/** A name letter by letter, each in the face its place in the line calls for. */
function Letters({ text, kind }: { text: string; kind: WishItem["kind"] }) {
  const cut = kind === "piece" ? text.trimEnd().lastIndexOf(" ") : Math.ceil(text.length / 2);
  return <>{[...text].map((ch, i) => <span key={i} className="wp-g" data-face={kind === "piece" ? (i < cut ? "light" : "bold") : i < cut ? "hammer" : "xxx"} style={at(i)}>{ch}</span>)}</>;
}

/** The sentence that adds something: the reader's words drop in, already set in the face they'll have on the poster. */
function Sentence({ kind, live, onAdd, onEmpty }: { kind: WishItem["kind"]; live: boolean; onAdd: (name: string) => boolean; onEmpty?: (() => void) | undefined }) {
  const copy = COPY[kind];
  const [value, setValue] = useState("");
  const [hint, setHint] = useState(0);
  const ghost = useRef<HTMLSpanElement>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!live || value || calm()) return;
    const turn = setInterval(() => { if (document.activeElement !== input.current) setHint(h => (h + 1) % copy.hints.length); }, 3000);
    return () => clearInterval(turn);
  }, [live, value, copy]);
  // A long name runs off the front, so the letters being typed stay in view.
  useIsoLayoutEffect(() => {
    const el = ghost.current;
    if (!el) return;
    el.dataset["long"] = "false";
    el.dataset["long"] = String(el.scrollWidth > el.clientWidth);
  }, [value]);
  return <form className="wp-say" onSubmit={event => {
    event.preventDefault();
    const name = value.trim();
    if (!name) { if (onEmpty) onEmpty(); else input.current?.focus(); return; }
    if (onAdd(name)) { setValue(""); input.current?.blur(); }
  }}>
    <i>{copy.lead}</i>
    <span className="wp-write">
      <input ref={input} value={value} maxLength={kind === "song" ? 200 : 80} aria-label={copy.ask} autoComplete="off" autoCapitalize="off" enterKeyHint="done" onChange={event => setValue(event.target.value)} />
      <span className="wp-ghost" ref={ghost} aria-hidden="true">
        {value ? <><Letters text={value} kind={kind} /><u /></> : <><u /><span className="wp-hint">{copy.hints[hint]}…</span></>}
      </span>
    </span>
    <Button type="submit" variant="edInk" size="cta" className="wp-btn"><span className="eh-mix"><i>{copy.go}</i> <b>It</b></span></Button>
  </form>;
}

/** The pieces as squares. Swiping picks the piece in the middle; picking a line anywhere else slides its square here. */
function Squares({ lines, on, onPick }: { lines: PosterLine[]; on: number; onPick: (id: string) => void }) {
  const track = useRef<HTMLUListElement>(null);
  const measured = useMeasure(track);
  // The page is moving the squares, so that scroll is not read as a swipe.
  const driving = useRef(false);
  const settle = useRef<ReturnType<typeof setTimeout>>(undefined);
  const swiped = useRef(false);
  const placed = useRef(false);
  const key = lines.map(line => line.id + line.title).join("|");
  useIsoLayoutEffect(() => {
    track.current?.querySelectorAll<HTMLElement>(".wp-set").forEach(set => {
      const stack = set.firstElementChild as HTMLElement;
      stack.style.transform = "none";
      for (const word of stack.children as unknown as HTMLElement[]) { word.style.fontSize = "100px"; word.style.fontSize = `${set.clientWidth / (word.offsetWidth || 1) * 100}px`; }
      stack.style.transform = `scaleY(${set.clientHeight / (stack.offsetHeight || 1)})`;
    });
  }, [key, measured]);
  useEffect(() => {
    const el = track.current, square = el?.children[on] as HTMLElement | undefined;
    if (swiped.current) { swiped.current = false; return; }
    if (!el || !square) return;
    const left = square.offsetLeft - (el.clientWidth - square.offsetWidth) / 2;
    if (Math.abs(el.scrollLeft - left) < 2) return;
    driving.current = true;
    clearTimeout(settle.current); settle.current = setTimeout(() => { driving.current = false; }, 900);
    el.scrollTo?.({ left, behavior: placed.current && !calm() ? "smooth" : "instant" });
    placed.current = true;
  }, [on, key, measured]);
  useEffect(() => () => clearTimeout(settle.current), []);
  const swipe = () => { driving.current = false; };
  const go = (step: number) => { const next = lines[(on + step + lines.length) % lines.length]; if (next) onPick(next.id); };
  return <div className="wp-rail">
    <ul className="wp-track" ref={track} tabIndex={0} aria-label="Your pieces, one square each" onPointerDown={swipe} onWheel={swipe} onKeyDown={swipe} onScroll={() => {
      const el = track.current;
      if (!el) return;
      clearTimeout(settle.current); settle.current = setTimeout(() => { driving.current = false; }, 140);
      if (driving.current) return;
      const middle = el.scrollLeft + el.clientWidth / 2;
      const away = [...el.children].map(child => Math.abs((child as HTMLElement).offsetLeft + (child as HTMLElement).offsetWidth / 2 - middle));
      const nearest = away.indexOf(Math.min(...away)), line = lines[nearest];
      if (line && nearest !== on) { swiped.current = true; onPick(line.id); }
    }}>
      {lines.map((line, i) => {
        const words = line.title.split(" "), last = words.length - 1;
        return <li key={line.id} className="wp-square" data-on={i === on} data-move={line.move} data-tone={line.tone} onClick={() => { if (i !== on) onPick(line.id); }}>
          <div className="wp-sq">
            <span className="sr-only">{line.name}</span>
            <div className="wp-set" aria-hidden="true"><div>{words.map((word, w) => <span key={w} className="wp-word" data-face={w === last ? "bold" : "light"}>
              {[...word].map((ch, c) => <span key={c} data-ball={!/o/i.test(word) || /o/i.test(ch) || undefined} style={at(c)}>{ch}</span>)}
            </span>)}</div></div>
            {line.show && <p className="wp-show"><b>{line.show.house}</b> <span>{line.show.when}</span></p>}
            <p>{line.about}</p>
          </div>
        </li>;
      })}
    </ul>
    {lines.length > 1 && <div className="wp-arrows">
      <Button variant="edLine" size="cta" className="wp-arrow" aria-label="Previous piece" onClick={() => go(-1)}><ArrowLeft aria-hidden /></Button>
      <Button variant="edLine" size="cta" className="wp-arrow" aria-label="Next piece" onClick={() => go(1)}><ArrowRight aria-hidden /></Button>
    </div>}
  </div>;
}

const SAYS: Record<SongSound, string> = { off: "", loaded: "In the player", playing: "Playing", paused: "Paused" };
const trackLink = (id: string) => `https://open.spotify.com/track/${id}`;

function Board({ kind, items, sample }: { kind: WishItem["kind"]; items: WantItem[]; sample?: typeof SAMPLE_WISH | undefined }) {
  const copy = COPY[kind];
  const saved = useMemo(() => posterLines(items, kind), [items, kind]);
  // An empty fashion list shows the labelled example piece, so the poster is never blank on a first visit.
  const example = useMemo(() => sample ? posterLines([{ ...sample, id: "sample" }], "piece").map(line => ({ ...line, sample: true })) : [], [sample]);
  const [all, setAll] = useState(false);
  const every = saved.length ? saved : example;
  const lines = all ? every : every.slice(0, SHOWN);
  const [picked, setPicked] = useState<string | null>(null);
  const [leaving, setLeaving] = useState<string | null>(null);
  const [held, setHeld] = useState(false);
  const [live, setLive] = useState(false);
  const [message, setMessage] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [finding, setFinding] = useState<{ start: string; from: HTMLElement | null; had: number } | null>(null);
  const [filing, setFiling] = useState<{ item: WantItem; from: HTMLElement | null } | null>(null);
  const [landed, setLanded] = useState<string | null>(null);
  const player = usePlayerIfAny();
  const studio = useStudio();
  const touched = useRef(false);
  const root = useRef<HTMLElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const leave = useRef<ReturnType<typeof setTimeout>>(undefined);
  const measured = useMeasure(list);
  const headingId = useId();
  const on = Math.max(0, lines.findIndex(line => line.id === picked));
  const line = lines[on];
  const key = lines.map(entry => entry.id + entry.title).join("|");
  const pick = (id: string) => { touched.current = true; setMessage(""); setNotice(null); setLanded(null); setPicked(id); };
  const item = items.find(entry => entry.id === line?.id);
  const track = studio.tracks.find(t => t.id === item?.saved);
  const filed = track ? playlistsWith(studio, track.id) : [];
  const sounds = Boolean(player && item?.song && playable(item.song));
  const sound = sounds ? songSound(player!, trackLink(item!.song!.spotify!)) : "off";
  /** Plays the song that stands tall, with the rest of the list behind it; pressed again, it pauses or resumes. */
  const listen = () => {
    touched.current = true;
    if (!player || !item?.song) return;
    if (sound !== "off") { player.toggle(); return; }
    const songs = [...items].reverse().flatMap(({ song }) => song && playable(song) ? [song] : []);
    player.playList(songQueue(songs.map(s => ({ ...s, link: trackLink(s.spotify!) }))), songs.indexOf(item.song));
  };

  useEffect(() => {
    if (!root.current || typeof IntersectionObserver === "undefined") return;
    const watch = new IntersectionObserver(([entry]) => setLive(entry!.isIntersecting));
    watch.observe(root.current);
    return () => watch.disconnect();
  }, []);
  useEffect(() => () => clearTimeout(leave.current), []);
  // A link straight to this list (Runway Songs has one) arrives before the saved items do, and they push it down the page. So
  // it is brought back into view as the page settles, until the reader scrolls or a moment has passed.
  useEffect(() => {
    const el = root.current;
    if (!el || window.location.hash !== `#${el.id}` || typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(() => el.scrollIntoView({ block: "start" }));
    const stop = () => { watch.disconnect(); clearTimeout(end); for (const type of ["wheel", "touchstart", "pointerdown", "keydown"]) window.removeEventListener(type, stop); };
    const end = setTimeout(stop, 2500);
    watch.observe(document.body);
    for (const type of ["wheel", "touchstart", "pointerdown", "keydown"]) window.addEventListener(type, stop, { passive: true });
    return stop;
  }, []);

  // Every line is set to the full width once, then only moved and stretched.
  useIsoLayoutEffect(() => {
    const el = list.current;
    if (!el || !el.clientWidth || !lines.length) return;
    const width = el.clientWidth, n = lines.length, gap = Math.max(8, width * .009);
    let area = Math.max(Math.min(window.innerHeight * .62, width * 1.35, 700) * Math.min(1, .4 + n * .14), n * 62);
    for (const [i, face] of [...el.querySelectorAll<HTMLElement>(".wp-line")].entries()) {
      const fit = `${measured}-${lines[i]!.title}`;
      if (face.dataset["fit"] !== fit) { face.style.fontSize = "100px"; face.style.fontSize = `${width / (face.offsetWidth || 1) * 100}px`; face.dataset["fit"] = fit; }
      if (n === 1) area = Math.min(area, face.offsetHeight * 2.2); // a long name standing alone would stretch too thin
    }
    const lead = n > 1 ? Math.min(3.1, 1.6 + n * .3) : 1, unit = (area - gap * (n - 1)) / (n - 1 + lead);
    let y = 0;
    [...el.children].forEach((row, i) => {
      const face = row.querySelector<HTMLElement>(".wp-line")!, tall = i === on ? unit * lead : unit;
      (row as HTMLElement).style.transform = `translateY(${y}px)`;
      face.style.transform = `scaleY(${tall / (face.offsetHeight || 1)})`;
      (row as HTMLElement).style.setProperty("--mid", `${tall / 2}px`);
      y += tall + gap;
    });
    el.style.height = `${area}px`;
    if (el.dataset["ready"] === "true") return;
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => { el.dataset["ready"] = "true"; }));
    return () => cancelAnimationFrame(frame);
  }, [key, on, measured]);

  // Until the reader touches it, the spotlight passes down the list by itself.
  useEffect(() => {
    if (!live || held || leaving || lines.length < 2 || touched.current || calm()) return;
    const next = setTimeout(() => { if (!touched.current && !document.hidden) setPicked(lines[(on + 1) % lines.length]!.id); }, 2600);
    return () => clearTimeout(next);
  }, [live, held, leaving, on, key]);

  const find = (start: string) => {
    touched.current = true;
    setMessage(""); setNotice(null); setLanded(null);
    setFinding({ start, from: document.activeElement as HTMLElement | null, had: items.length });
    return true;
  };
  const stopFinding = () => { if (finding && items.length > finding.had) setPicked(null); setFinding(null); };
  /** Closes the sheet on a song that is already here. */
  const view = (savedId: string) => {
    const there = items.find(entry => entry.saved === savedId);
    setFinding(null); setNotice(null);
    if (!there) return;
    if (every.findIndex(entry => entry.id === there.id) >= SHOWN) setAll(true);
    setPicked(there.id); setLanded(there.id);
  };
  const add = (name: string) => {
    touched.current = true;
    if (addWish({ kind, name, detail: "", link: "", note: "" })) { setPicked(null); setMessage(""); return true; }
    const same = items.find(item => item.kind === kind && item.name === name && item.from === undefined);
    if (same) setPicked(same.id);
    setMessage(same ? `${name} is already on your ${copy.first} List.` : "Your device storage is full. Remove a few saved pieces with photos, then try again.");
    return false;
  };
  const takeOff = () => {
    if (!line || !item || leaving) return;
    touched.current = true;
    setNotice(null); setLanded(null);
    setLeaving(line.id);
    leave.current = setTimeout(() => {
      setPicked((lines[on + 1] ?? lines[on - 1])?.id ?? null);
      const back = takeOffList(item);
      setNotice(back ? { tone: "note", text: `Took “${line.name}” off the list`, actions: [{ label: "Undo", onClick: () => { if (back()) { setPicked(line.id); setNotice({ tone: "note", text: `“${line.name}” is back on the list` }); } else setNotice(FULL); } }] } : FULL);
      setLeaving(null);
    }, calm() ? 0 : 360);
  };

  return <section className="wp" id={`want-${kind}s`} ref={root} data-kind={kind} data-held={held || !live} aria-labelledby={headingId} onPointerDown={() => { touched.current = true; }}>
    {kind === "song" ? <h2 id={headingId} className="sr-only">Play List</h2> : <header className="wp-mast">
      <h2 id={headingId} aria-label={`${copy.first} List`}><span>{copy.first}</span> <span style={{ transform: `scaleY(${Math.min(1.24, 1 + saved.length * .03)})` }}>List</span></h2>
      <p><b>{nn(saved.length)}</b> {saved.length === 1 ? copy.one : copy.many}</p>
    </header>}
    <Sentence kind={kind} live={live && !held} onAdd={kind === "song" ? find : add} onEmpty={kind === "song" ? () => find("") : undefined} />
    {message && <p className="wp-message" role="status">{message}</p>}
    <div className="wp-poster">
      <div className="wp-bar"><span>{line?.sample ? "Sample piece" : kind === "song" ? `${nn(saved.length)} ${saved.length === 1 ? copy.one : copy.many}` : copy.tip}</span>
        {lines.length > 0 && <button type="button" className="wp-hold" aria-pressed={held} onClick={() => setHeld(value => !value)}>{held ? "Move again" : "Hold still"}</button>}</div>
      {lines.length === 0 && <p className="wp-empty">Nothing yet. Finish the sentence above.</p>}
      <ol className="wp-lines" ref={list} hidden={!lines.length} aria-label={`Your ${copy.first} List`}>
        {lines.map((entry, i) => <li key={entry.id} data-on={i === on} data-leaving={entry.id === leaving || undefined}>
          <button type="button" className="wp-line" aria-label={entry.name} aria-pressed={i === on} data-land={entry.id === landed || undefined} onClick={() => pick(entry.id)} onPointerEnter={event => { if (event.pointerType === "mouse") pick(entry.id); }}><Letters text={entry.title} kind={kind} /></button>
        </li>)}
      </ol>
      {every.length > SHOWN && <button type="button" className="wp-hold wp-all" aria-expanded={all} onClick={() => { touched.current = true; setAll(value => !value); }}>{all ? "Show the latest" : `Show all ${every.length}`}</button>}
      {line && <div className="wp-card" data-sounds={sounds || undefined}>
        <span className="wp-no">{line.sample ? "00" : nn(on + 1)}</span>
        <p><small>{line.from}{sound !== "off" && <> · <mark data-live={sound === "playing" || undefined}>{SAYS[sound]}</mark></>}</small>{[line.name !== line.title && line.name, line.detail].filter(Boolean).join(" · ") || copy.blank}
          {line.link && <> <a href={line.link} target="_blank" rel="noopener noreferrer" aria-label={`Open ${line.name}`}>Open<ArrowUpRight aria-hidden /></a></>}
          {track && <button type="button" className="wp-file" aria-label={`Add ${line.name} to a playlist`} onClick={event => setFiling({ item: item!, from: event.currentTarget })}>{filed.length ? `In ${listNames(filed.map(p => p.name))}` : "Add to playlist"}</button>}</p>
        {sounds && <Button variant="edLine" size="cta" className="wp-btn wp-play" data-live={sound === "playing" || undefined} aria-label={sound === "playing" ? `Pause ${line.name}` : `Play ${line.name}`} onClick={listen}>{sound === "playing" ? <Pause className="fill-current" aria-hidden /> : <Play className="fill-current" aria-hidden />}<span className="eh-mix"><i>{sound === "playing" ? "Pause" : "Play"}</i> <b data-face="xxx">It</b></span></Button>}
        {line.sample
          ? <><p className="wp-sample">{line.note}</p><Button variant="edLine" size="cta" className="wp-btn" aria-label={`Keep the sample ${line.name} on your Want List`} onClick={() => { touched.current = true; if (sample) { const { alt: _alt, ...wish } = sample; addWish(wish); } }}><span className="eh-mix"><i>Keep it</i> <b data-face="xxx">On the list</b></span></Button></>
          : <><textarea key={line.id} rows={Math.max(1, Math.ceil(line.note.length / 34))} defaultValue={line.note} maxLength={200} aria-label={`Your note on ${line.name}`} placeholder={copy.thought} onBlur={event => { if (item && event.target.value !== line.note) noteOnList(item, event.target.value); }} />
            <Button variant="edLine" size="cta" className="wp-btn" aria-label={`Take ${line.name} off the list`} onClick={takeOff}><span className="eh-mix"><i>Take it</i> <b data-face="xxx">Off the list</b></span></Button></>}
      </div>}
    </div>
    <div className="ms wp-note"><NoticeLine notice={finding ? null : notice} onClose={() => setNotice(null)} /></div>
    {finding && <AddSongSheet start={finding.start} opener={finding.from} notice={notice} setNotice={setNotice} onClose={stopFinding} onView={view}
      onPreview={() => { if (player?.playing) player.toggle(); }}
      onPlaylist={(id, from) => { const entry = items.find(x => x.saved === id); if (entry) setFiling({ item: entry, from }); }}
      onImported={text => { stopFinding(); setNotice({ tone: "done", text }); }} />}
    {filing && <PlaylistSheet track={studio.tracks.find(t => t.id === filing.item.saved)!} opener={filing.from} onClose={() => setFiling(null)} onAdded={lists => {
      const id = filing.item.saved!, name = filing.item.name;
      setFiling(null);
      setNotice({ tone: "done", text: `Added “${name}” to ${listNames(lists.map(p => p.name))}`, actions: [{ label: "Undo", onClick: () => setNotice(setInPlaylists(lists.map(p => p.id), id, false) ? { tone: "note", text: `Took “${name}” back out` } : FULL) }] });
    }} />}
    {kind === "piece" && lines.length > 0 && <Squares lines={lines} on={on} onPick={pick} />}
  </section>;
}

export function WantPosters({ items, sample }: { items: WantItem[]; sample?: typeof SAMPLE_WISH | undefined }) {
  return <div className="wp-lists"><Board kind="piece" items={items} sample={sample} /><Board kind="song" items={items} /></div>;
}

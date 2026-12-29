// The editorial home's five acts, in reading order. Copy and pictures come from the journal's own data
// (src/data/home.ts via src/lib/editorial-home.ts); credits the journal doesn't hold stay as bracketed placeholders.
import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Bookmark, Check, Pause, Play, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useWantList } from "@/lib/want-songs";
import { addWish, removeWish, useWishlist } from "@/lib/wishlist";
import { findWish } from "@/lib/listening-room";
import { runwayRoomLink } from "@/lib/runway-shelf";
import { clock, deckOf, featureAlt, featureTrack, ISSUE_NUMBER, leadStory, nn, portraitStory, quoteStory, runwayFormula, soundStyles, splitWord, type FormulaItem } from "@/lib/editorial-home";
import type { Story } from "@/data/home";
import { CoverForm } from "./CoverForm";
import { KineticPiece } from "./KineticPiece";
import { usePastTop, usePlayer, useRunwayPlayer, Waveform } from "./EditorialPlayer";
import { useDockingMark } from "./dockingMark";

/** A 12px magnetic pull toward the pointer, for fine pointers that haven't asked for reduced motion. */
function useMagnet<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !window.matchMedia("(pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;
    const RADIUS = 12;
    const move = (e: PointerEvent) => {
      const box = el.getBoundingClientRect();
      const dx = e.clientX - (box.left + box.width / 2);
      const dy = e.clientY - (box.top + box.height / 2);
      const reach = Math.max(box.width, box.height) / 2 + RADIUS;
      if (Math.hypot(dx, dy) > reach) { el.style.translate = ""; return; }
      el.style.translate = `${(dx / reach) * RADIUS}px ${(dy / reach) * RADIUS}px`;
    };
    const leave = () => { el.style.translate = ""; };
    window.addEventListener("pointermove", move, { passive: true });
    el.addEventListener("pointerleave", leave);
    return () => { window.removeEventListener("pointermove", move); el.removeEventListener("pointerleave", leave); };
  }, []);
  return ref;
}

const FEATURE_INDEX = -1; // resolved against the queue: Shop the Sound's record is always last

/* ─── Act I ─────────────────────────────────────────────────────────────── */
/** The rail's rotating line: a sound, the way of dressing it made, and the story that says so. It waits while pointed at
 *  or focused, has its own hold button, and starts held for readers who asked for less motion. */
function SoundStyleLine({ onRead }: { onRead: (s: Story) => void }) {
  const [at, setAt] = useState(0);
  const [held, setHeld] = useState(false);
  const [over, setOver] = useState(false);
  useEffect(() => { if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setHeld(true); }, []);
  useEffect(() => {
    if (held || over) return;
    const id = window.setInterval(() => { if (!document.hidden) setAt(i => (i + 1) % soundStyles.length); }, 4500);
    return () => window.clearInterval(id);
  }, [held, over]);
  const { sound, style, story } = soundStyles[at]!;
  const [first, second] = splitWord(sound);
  return <div className="eh-rail-link" onPointerEnter={() => setOver(true)} onPointerLeave={() => setOver(false)}
    onFocus={() => setOver(true)} onBlur={() => setOver(false)}>
    <button type="button" className="eh-rail-pair" onClick={() => onRead(story)} aria-label={`${sound}, ${style}. Read ${story.title}`}>
      <span key={sound} className="eh-rail-pair-in"><span className="eh-rail-sound"><span>{first}</span><span>{second}</span></span><span className="eh-rail-style"><ArrowRight aria-hidden />{style}</span></span>
    </button>
    <button type="button" className="eh-rail-hold" onClick={() => setHeld(h => !h)} aria-label={held ? "Resume the rotating connections" : "Hold the rotating connections"}>
      {held ? <Play aria-hidden /> : <Pause aria-hidden />}
    </button>
  </div>;
}

/** The header's sound row: the same player as the dock, which steps aside while this row is showing. Like the dock, it
 *  stays away until the reader is past the record stack, which has its own play button. */
function BarPlayer() {
  const { track, playing, positionMs, durationMs, blocked, toggle } = usePlayer();
  const past = usePastTop();
  return <div className="eh-act eh-bar-player" role="group" aria-label="Player" data-shown={past} inert={!past}>
    <Button variant="edBarPlay" size="roundMd" className="size-11" aria-label={playing ? `Pause ${track.title}` : `Play ${track.title}`} onClick={toggle}>
      {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
    </Button>
    <span className="eh-bar-state">{playing ? <><Waveform playing />Now playing</> : positionMs > 0 ? "Paused" : <span className="eh-dock-upnext"><span className="eh-dock-up">Up</span> <span className="eh-dock-next">next</span></span>}</span>
    <p className="eh-bar-track"><em>{track.title}</em> — {track.artist}</p>
    {blocked
      ? <a className="eh-dock-link" href={track.link} target="_blank" rel="noopener noreferrer">Spotify <ArrowUpRight aria-hidden /></a>
      : <span className="eh-bar-note">{playing ? `${clock(positionMs)} / ${clock(durationMs)}` : "Sound on request"}</span>}
  </div>;
}

/** The wordmark opens the page alone. Scrolling shrinks it into the corner as the header's logo, and the header slides in
 *  behind it as it lands (or sooner, for anyone who tabs into it). The menu and sound rows fold away while reading down
 *  the page and return on the way up. */
export function ActMasthead({ onSearch, searchOpen, onRead }: { onSearch: () => void; searchOpen: boolean; onRead: (s: Story) => void }) {
  const wants = useWantList();
  const { mark, flight, strap, bar, logo, docked, open, live } = useDockingMark();
  const toTop = (e: React.MouseEvent) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); };
  return <>
    <div className="eh-topbar" data-shown={docked} data-open={open} data-live={live}>
      <div ref={bar} className="eh-bar-main">
        <div className="eh-act eh-rail">
          <div className="eh-rail-lead">
            <a ref={logo} className="eh-rail-logo" href="#" onClick={toTop} aria-label="Melodylust, back to the top"><span>MELODYLUST</span></a>
            <p className="eh-rail-issue"><span className="eh-rail-no"><span className="eh-rail-issue-word">Issue</span> <span className="eh-rail-issue-no">{ISSUE_NUMBER}</span></span><i aria-hidden /><span className="eh-rail-tag">Fashion runway<br />soundtrack magazine</span><span className="eh-rail-here" aria-hidden>Editorial</span></p>
          </div>
          <SoundStyleLine onRead={onRead} />
          <div className="eh-rail-tools">
            <Button variant="edRail" size="cta" className="eh-rail-tool" aria-label="Search fashion and music" aria-haspopup="dialog" aria-expanded={searchOpen} onClick={onSearch}><Search aria-hidden /><span>Search</span></Button>
            <span className="eh-rail-sep" aria-hidden />
            <Button asChild variant="edRail" size="cta" className="eh-rail-tool eh-rail-want"><a href="#wishlist" aria-label={`Want list (${nn(wants.length)})`}><Bookmark aria-hidden /><span>Want list ({nn(wants.length)})</span>{wants.length > 0 && <sup aria-hidden>{wants.length}</sup>}</a></Button>
          </div>
        </div>
      </div>
      <div className="eh-bar-more">
        <nav className="eh-act eh-bar-nav" aria-label="Main">
          <Link to="/home" aria-current="page">Editorial</Link>
          <Link to="/runway-songs">Runway<span> archive</span></Link>
          <Link to="/listening-room" activeOptions={{ exact: true }}><span>Listening </span>Room <ArrowUpRight aria-hidden /></Link>
        </nav>
        <BarPlayer />
      </div>
    </div>
    <span ref={flight} className="eh-mark-flight" data-live={live} aria-hidden="true">MELODYLUST</span>
    <header className="eh-act eh-masthead" data-live={live}>
      <h1 ref={mark} className="eh-mark" aria-label="Melodylust">MELODYLUST</h1>
      <p ref={strap} className="eh-submark"><span>Fashion runway soundtracks</span></p>
    </header>
  </>;
}

/* ─── Act II ────────────────────────────────────────────────────────────── */
export function ActLeadStory({ onRead }: { onRead: (s: Story) => void }) {
  const { queue, index, playing, play } = useRunwayPlayer();
  const magnet = useMagnet<HTMLButtonElement>();
  const lead = queue[0]!;
  const leadPlaying = playing && index === 0;
  return <section className="eh-act eh-lead" aria-labelledby="eh-lead-title">
    <figure className="eh-lead-frame eh-hover-img">
      <img src={leadStory.image} alt="Models walk Prada’s SS27 runway across a glass-and-steel floor, a teal leather suit at the centre" width={2000} height={915} fetchPriority="high" />
      <span className="eh-grain" aria-hidden />
      <Button ref={magnet} variant="edPlay" size="roundLg" className="eh-lead-play" data-playing={leadPlaying}
        aria-label={leadPlaying ? "Pause the soundscape" : `Play the soundscape: ${lead.title} by ${lead.artist}`} onClick={() => play(0)}>
        {leadPlaying ? <Pause aria-hidden /> : <Play aria-hidden />}
      </Button>
      <figcaption className="eh-caption">Photograph: prada.com</figcaption>
    </figure>
    <div className="eh-lead-copy">
      <span className="eh-kicker">{leadStory.category} / Sound direction</span>
      <h2 className="eh-lead-title" id="eh-lead-title">{leadStory.title}</h2>
      <p className="eh-deck">{deckOf(leadStory.intro)}</p>
      <dl className="eh-lead-meta">
        <div><dt>The record</dt><dd>“{lead.title}” — {lead.artist}</dd></div>
        <div><dt>Soundscape</dt><dd>{lead.house} · {lead.show}</dd></div>
        <div><dt>Genre</dt><dd>{leadStory.genre}</dd></div>
        <div><dt>Words</dt><dd>[Byline]</dd></div>
        <div><dt>Filed</dt><dd>{leadStory.date}</dd></div>
      </dl>
      <div className="eh-lead-actions">
        <Button variant="edInk" size="cta" onClick={() => onRead(leadStory)}>Read the story <ArrowRight aria-hidden /></Button>
        <a href={runwayRoomLink(lead)} className="eh-link eh-quiet">+ Take the track to the Listening Room</a>
      </div>
    </div>
  </section>;
}

/* ─── Act III ───────────────────────────────────────────────────────────── */
export function ActShopTheSound() {
  const { queue, index, playing, play } = useRunwayPlayer();
  const featureAt = queue.length + FEATURE_INDEX;
  const onRecord = playing && index === featureAt;
  return <section className="eh-act eh-shop" aria-labelledby="eh-shop-title">
    <ActHead number="02" kicker="Shop the sound" id="eh-shop-title">The wardrobe, tuned to the record</ActHead>
    <div className="eh-shop-grid">
      <div className="eh-vinyl-col">
        <button type="button" className="eh-vinyl" data-playing={onRecord} onClick={() => play(featureAt)}
          aria-label={onRecord ? `Lift the needle: pause ${featureTrack.title}` : `Drop the needle: play ${featureTrack.title} by ${featureTrack.artist}`}>
          <span className="eh-vinyl-disc" aria-hidden><img src={featureTrack.art} alt="" width={640} height={640} loading="lazy" /></span>
          <span className="eh-vinyl-arm" aria-hidden />
        </button>
        <p className="eh-vinyl-label"><Waveform playing={onRecord} /><span><b>{featureTrack.title}</b> — {featureTrack.artist}</span></p>
        <p className="eh-caption">{onRecord ? "Tap the record to lift the needle." : "Tap the record to drop the needle."} <span className="sr-only">{featureAlt}</span></p>
      </div>
      <div className="eh-formula">
        <h3 className="eh-mix eh-formula-title"><i>The</i> <b>Runway</b> <b>Formula</b></h3>
        <p className="eh-formula-lead">{runwayFormula.lead} <b>{runwayFormula.equation}</b></p>
        <LookCarousel items={runwayFormula.items} from="Prada SS27" />
      </div>
      <blockquote className="eh-stylist">
        <span className="eh-kicker">The everyday version</span>
        <p>{runwayFormula.everyday}</p>
        <p className="eh-stylist-tie">{runwayFormula.tieIn}</p>
        <footer>
          <span className="eh-caption">Sources</span>
          <ul className="eh-sources" role="list">
            {runwayFormula.sources.map(src => <li key={src.url}><a className="eh-link eh-quiet" href={src.url} target="_blank" rel="noopener noreferrer">{src.title}</a></li>)}
          </ul>
        </footer>
      </blockquote>
    </div>
  </section>;
}

/** Section 02's looks: a native scroll-snap row (swipe, trackpad or the arrow buttons), one card per formula piece,
 *  each a poster in moving type with its Want List button underneath. The type runs only while its card is on screen, and
 *  the reader can hold it. */
function LookCarousel({ items, from }: { items: readonly FormulaItem[]; from: string }) {
  const wants = useWishlist();
  const track = useRef<HTMLOListElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });
  const [current, setCurrent] = useState(0);
  const [held, setHeld] = useState(false);
  useEffect(() => {
    const cards = [...(track.current?.children ?? [])] as HTMLElement[];
    if (typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(seen => seen.forEach(({ target, isIntersecting }) => { (target as HTMLElement).dataset["live"] = String(isIntersecting); }), { threshold: 0.2 });
    cards.forEach(c => io.observe(c.querySelector(".eh-look-frame") ?? c));
    return () => io.disconnect();
  }, []);
  const measure = useCallback(() => {
    const el = track.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setEdge({ start: el.scrollLeft <= 2, end: el.scrollLeft >= max - 2 });
    const card = el.firstElementChild as HTMLElement | null;
    if (card) {
      const step = card.offsetWidth + parseFloat(getComputedStyle(el).columnGap || "0");
      setCurrent(el.scrollLeft >= max - 2 ? items.length - 1 : Math.round(el.scrollLeft / step));
    }
  }, [items.length]);
  useEffect(() => {
    measure();
    const el = track.current;
    if (!el) return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure]);
  const go = (dir: 1 | -1) => {
    const el = track.current;
    const card = el?.firstElementChild as HTMLElement | null;
    if (!el || !card) return;
    const step = card.offsetWidth + parseFloat(getComputedStyle(el).columnGap || "0");
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * step, behavior: still ? "auto" : "smooth" });
  };
  return <div className="eh-looks" data-held={held} role="region" aria-roledescription="carousel" aria-label="The formula, piece by piece">
    <div className="eh-looks-bar">
      <span className="eh-looks-count" aria-live="polite"><b>{nn(current + 1)}</b> / {nn(items.length)}</span>
      <div className="eh-looks-nav">
        <Button variant="edDockIcon" size="roundMd" className="eh-looks-hold size-11" aria-label={held ? "Resume the moving type" : "Hold the moving type still"} onClick={() => setHeld(h => !h)}>{held ? <Play aria-hidden /> : <Pause aria-hidden />}</Button>
        <Button variant="edWant" size="roundMd" className="size-11" aria-label="Previous piece" disabled={edge.start} onClick={() => go(-1)}><ArrowLeft aria-hidden /></Button>
        <Button variant="edWant" size="roundMd" className="size-11" aria-label="Next piece" disabled={edge.end} onClick={() => go(1)}><ArrowRight aria-hidden /></Button>
      </div>
    </div>
    <ol ref={track} className="eh-looks-track" role="list" tabIndex={0} aria-label="Pieces" onScroll={measure}>
      {items.map((item, i) => {
        const saved = findWish(wants, "piece", item.label, from);
        return <li key={item.label} className="eh-look" aria-roledescription="slide" aria-label={`${i + 1} of ${items.length}: ${item.label}`}>
          <div className="eh-look-frame">
            <KineticPiece poster={item.poster} no={nn(i + 1)} />
          </div>
          <Button variant="edWantBar" size="cta" className="eh-want-bar" aria-pressed={!!saved}
            aria-label={saved ? `Remove ${item.label} from your Want List` : `Add ${item.label} to your Want List`}
            onClick={() => saved ? removeWish(saved.id) : addWish({ kind: "piece", name: item.label, detail: item.price ? `${item.caption} · ${item.price}` : item.caption, link: "", note: "", from })}>
            <span className="eh-mix"><i>{saved ? "On your" : "Add to"}</i> <b>Want</b> <b>List</b></span>
            {saved ? <Check aria-hidden /> : <Plus aria-hidden />}
          </Button>
          <div className="eh-look-text">
            <span className="eh-look-kicker">{item.role} <span aria-hidden>·</span> {item.designer}</span>
            <h3 className="eh-look-name">{item.label}</h3>
            <p className="eh-look-caption">{item.caption}</p>
            <p className="eh-look-note">{item.note}</p>
            {item.price && <span className="eh-look-price">{item.price}</span>}
          </div>
        </li>;
      })}
    </ol>
  </div>;
}

/* ─── Act IV ────────────────────────────────────────────────────────────── */
export function ActStoryGrid({ onRead }: { onRead: (s: Story) => void }) {
  return <section className="eh-act eh-grid" aria-labelledby="eh-grid-title">
    <ActHead number="03" kicker="Fashion soundscapes" id="eh-grid-title">Stories in a minor key</ActHead>
    <div className="eh-grid-cols">
      <article className="eh-portrait">
        {/* A drawn cover, no photo: one soft green form on fig, with the title set over it. */}
        <h3 className="eh-cover-head"><button type="button" className="eh-portrait-frame eh-cover" onClick={() => onRead(portraitStory)}>
          <CoverForm />
          <span className="eh-cover-title">{portraitStory.title}</span>
          <span className="eh-cover-line" aria-hidden>{portraitStory.genre} &amp; minimalist tailoring</span>
        </button></h3>
        <span className="eh-kicker">{portraitStory.category} · {portraitStory.date}</span>
        <p className="eh-portrait-deck">{deckOf(portraitStory.intro, 1)}</p>
      </article>
      <figure className="eh-pull">
        <blockquote><p>{deckOf(quoteStory.intro, 1)}</p></blockquote>
        <figcaption><span className="eh-kicker">From</span> <button type="button" className="eh-link" onClick={() => onRead(quoteStory)}>{quoteStory.title}</button></figcaption>
      </figure>
      <AlbumPlayer />
    </div>
  </section>;
}

/** Joint credits break between names, never inside one: "Thomas Tallis · / The Tallis Scholars". */
const wholeNames = (credit: string) => credit.split(" · ").map(name => name.replace(/ /g, "\u00a0")).join(" · ");

/** Act III's runway tracks as a record player: the loaded track as a feature card with its sleeve, the next five beneath. */
function AlbumPlayer() {
  const { queue, index, playing, positionMs, durationMs, play } = useRunwayPlayer();
  const at = queue[index] ? index : 0;
  const now = queue[at];
  if (!now) return null;
  const upNext = Array.from({ length: Math.min(5, queue.length - 1) }, (_, k) => (at + 1 + k) % queue.length);
  const live = playing && durationMs > 0;
  const progress = durationMs > 0 ? Math.min(100, (positionMs / durationMs) * 100) : 0;
  return <div className="eh-feed eh-album-player" data-playing={playing}>
    <h3 className="eh-kicker eh-feed-head">Runway tracks <span className="eh-album-count">{nn(at + 1)} / {nn(queue.length)}</span></h3>
    <article className="eh-album-now" aria-label={`Now loaded: ${now.title} by ${now.artist}`}>
      <div className="eh-album-sleeve">
        {now.art ? <img src={now.art} alt={`Album art for ${now.title} by ${now.artist}`} width={640} height={640} loading="lazy" /> : <span className="eh-album-blank" aria-hidden>{nn(at + 1)}</span>}
        <Button variant="edPlay" size="roundLg" className="eh-album-play" data-playing={playing}
          aria-label={playing ? `Pause ${now.title}` : `Play ${now.title} by ${now.artist}`} onClick={() => play(at)}>
          {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
        </Button>
      </div>
      <div className="eh-album-meta">
        <span className="eh-kicker eh-album-state">{playing ? <><Waveform playing bars={3} /> Now playing</> : positionMs > 0 ? "Paused" : "Up first"}</span>
        <p className="eh-album-house"><b>{now.house}</b><span>{now.show}</span></p>
        <h4 className="eh-album-title">{now.title}</h4>
        <p className="eh-album-credit">{now.artist}</p>
        <div className="eh-album-progress" aria-hidden><span style={{ width: `${progress}%` }} /></div>
        <span className="eh-album-time">{live || positionMs > 0 ? `${clock(positionMs)} / ${clock(durationMs)}` : "Press play to hear the runway"}</span>
      </div>
    </article>
    <h4 className="eh-kicker eh-album-next-head">Up next</h4>
    <ol className="eh-feed-list">
      {upNext.map(i => {
        const t = queue[i]!;
        return <li key={t.link} className="eh-feed-row eh-album-row">
          <button type="button" className="eh-album-row-btn" aria-label={`Play ${t.title} by ${t.artist}, heard at ${t.house}`} onClick={() => play(i)}>
            {t.art ? <img src={t.art} alt="" width={56} height={56} loading="lazy" /> : <span className="eh-album-thumb-blank" aria-hidden />}
            <span className="eh-feed-text"><i className="eh-album-row-house">{t.house}</i><b>{t.title}</b><span>{wholeNames(t.artist)}</span></span>
            <span className="eh-feed-time">{nn(i + 1)}</span>
          </button>
        </li>;
      })}
      <li className="eh-feed-row eh-album-row">
        <Link to="/runway-songs" className="eh-album-row-btn eh-album-all">
          <span className="eh-album-all-tile" aria-hidden><Play /></span>
          <span className="eh-feed-text"><i className="eh-album-row-house">All the shows</i> <b>Runway Songs</b> <span>{wholeNames("One runway at a time")}</span></span>
          <ArrowRight className="eh-album-all-go" aria-hidden />
        </Link>
      </li>
    </ol>
  </div>;
}

/* ─── Act V ─────────────────────────────────────────────────────────────── */
export function ActPassage() {
  return <section className="eh-passage" aria-labelledby="eh-passage-title">
    <div className="eh-passage-inner">
      {/* A poster in the two Hammers. The words are drawn in pieces, so the heading itself is said once, whole. */}
      <h2 className="eh-passage-title" id="eh-passage-title">
        <span className="sr-only">Step into the Listening Room — the season’s runway soundtracks, sequenced for the night.</span>
        <span className="eh-passage-lead" aria-hidden><i>Step into</i> <b>the</b></span>
        <span className="eh-passage-name" aria-hidden><span><b>Listen</b><i>ing</i></span><span><i>Ro</i><b>om</b></span></span>
        <span className="eh-passage-line" aria-hidden><i>The season’s runway soundtracks,</i><b>sequenced for the night.</b></span>
      </h2>
      <Link to="/listening-room" className="eh-passage-cta">Enter the room <ArrowRight aria-hidden /></Link>
    </div>
  </section>;
}

export function ActHead({ number, kicker, id, children }: { number: string; kicker: string; id: string; children: ReactNode }) {
  return <div className="eh-act-head">
    <span className="eh-act-no" aria-hidden>N° {number}</span>
    <span className="eh-kicker">{kicker}</span>
    <h2 className="eh-act-title" id={id}>{children}</h2>
  </div>;
}

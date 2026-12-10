// The editorial home's five acts, in reading order. Copy and pictures come from the journal's own data
// (src/data/home.ts via src/lib/editorial-home.ts); credits the journal doesn't hold stay as bracketed placeholders.
import { Link } from "@tanstack/react-router";
import { useEffect, useRef, type ReactNode } from "react";
import { ArrowRight, Check, Pause, Play, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { addWish, removeWish, useWishlist } from "@/lib/wishlist";
import { findWish } from "@/lib/listening-room";
import { runwayRoomLink } from "@/lib/runway-shelf";
import { clock, deckOf, featureAlt, featureTrack, leadStory, nn, portraitStory, quoteStory, runwayFormula } from "@/lib/editorial-home";
import type { Story } from "@/data/home";
import { usePlayer, Waveform } from "./EditorialPlayer";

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
export function ActMasthead({ onSearch, searchOpen }: { onSearch: () => void; searchOpen: boolean }) {
  const { track, playing, index, play } = usePlayer();
  const wants = useWishlist();
  return <header className="eh-act eh-masthead">
    <div className="eh-rail">
      <span className="eh-rail-issue"><span className="eh-rail-issue-word">Issue</span> <span className="eh-rail-issue-no">01</span><span className="eh-rail-city"> <span aria-hidden>//</span> Paris — New York</span></span>
      <button type="button" className="eh-rail-now" onClick={() => play(index)} aria-label={`${playing ? "Pause" : "Play"} ${track.title} by ${track.artist}`}>
        <Waveform playing={playing} />
        <span className="eh-rail-now-label">{playing ? "Now playing:" : <span className="eh-rail-upnext">Up next:</span>}</span>
        <span className="eh-rail-now-track">{track.title} — {track.artist}</span>
      </button>
      <div className="eh-rail-tools">
        <Button variant="edRail" size="roundSm" className="size-11" aria-label="Fashion and music search" aria-haspopup="dialog" aria-expanded={searchOpen} onClick={onSearch}><Search aria-hidden /></Button>
        <span className="eh-rail-sep" aria-hidden />
        <a className="eh-link eh-rail-want" href="#wishlist">Want list ({nn(wants.length)})</a>
      </div>
    </div>
    <h1 className="eh-mark" aria-label="Melody Lust">MELODYLUST</h1>
    <p className="eh-submark"><span>Fashion runway soundtracks</span></p>
  </header>;
}

/* ─── Act II ────────────────────────────────────────────────────────────── */
export function ActLeadStory({ onRead }: { onRead: (s: Story) => void }) {
  const { queue, index, playing, play } = usePlayer();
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
  const { queue, index, playing, play } = usePlayer();
  const wants = useWishlist();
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
        <p className="eh-formula-lead">{runwayFormula.lead} <b>{runwayFormula.equation}</b></p>
        <ol className="eh-garments" role="list">
          {runwayFormula.items.map((item, i) => {
            const saved = findWish(wants, "piece", item.label, "Prada SS27");
            return <li key={item.label} className="eh-garment">
              <div className="eh-garment-tile" aria-hidden><span>{nn(i + 1)}</span></div>
              <div className="eh-garment-text">
                <span className="eh-garment-house">{item.role}</span>
                <h3 className="eh-garment-name">{item.label}</h3>
                <p className="eh-garment-note">{item.note}</p>
              </div>
              <Button variant="edWant" size="roundMd" className="size-11" aria-pressed={!!saved}
                aria-label={saved ? `Remove ${item.label} from your Want List` : `Add ${item.label} to your Want List`}
                onClick={() => saved ? removeWish(saved.id) : addWish({ kind: "piece", name: item.label, detail: item.note, link: "", note: "", from: "Prada SS27" })}>
                {saved ? <Check aria-hidden /> : <Plus aria-hidden />}
              </Button>
            </li>;
          })}
        </ol>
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

/* ─── Act IV ────────────────────────────────────────────────────────────── */
export function ActStoryGrid({ onRead }: { onRead: (s: Story) => void }) {
  const { queue, index, playing, positionMs, durationMs, play } = usePlayer();
  const feed = queue.slice(0, 6);
  return <section className="eh-act eh-grid" aria-labelledby="eh-grid-title">
    <ActHead number="03" kicker="Fashion soundscapes" id="eh-grid-title">Stories in a minor key</ActHead>
    <div className="eh-grid-cols">
      <article className="eh-portrait">
        <button type="button" className="eh-portrait-frame eh-hover-img" onClick={() => onRead(portraitStory)} aria-label={`Read ${portraitStory.title}`}>
          <img src={portraitStory.image} alt="" width={1600} height={2133} loading="lazy" />
          <span className="eh-tag">{portraitStory.genre} &amp; minimalist tailoring</span>
        </button>
        <span className="eh-kicker">{portraitStory.category} · {portraitStory.date}</span>
        <h3 className="eh-portrait-title"><button type="button" className="eh-link" onClick={() => onRead(portraitStory)}>{portraitStory.title}</button></h3>
        <p className="eh-portrait-deck">{deckOf(portraitStory.intro, 1)}</p>
      </article>
      <figure className="eh-pull">
        <blockquote><p>{deckOf(quoteStory.intro, 1)}</p></blockquote>
        <figcaption><span className="eh-kicker">From</span> <button type="button" className="eh-link" onClick={() => onRead(quoteStory)}>{quoteStory.title}</button></figcaption>
      </figure>
      <div className="eh-feed">
        <h3 className="eh-kicker eh-feed-head">Runway tracks</h3>
        <ol className="eh-feed-list">
          {feed.map((t, i) => {
            const active = i === index;
            const on = active && playing;
            return <li key={t.link} className="eh-feed-row" data-active={active} data-playing={on}>
              <Button variant="edFeedPlay" size="roundMd" className="size-11" aria-label={on ? `Pause ${t.title}` : `Play ${t.title} by ${t.artist}`} onClick={() => play(i)}>
                {on ? <Pause aria-hidden /> : <Play aria-hidden />}
              </Button>
              <span className="eh-feed-text"><b>{t.title}</b><span>{t.artist} · {t.house}</span></span>
              <span className="eh-feed-time">{active && durationMs > 0 ? clock(positionMs) : nn(i + 1)}</span>
            </li>;
          })}
        </ol>
        <Link to="/runway-songs" className="eh-link eh-quiet">The full runway archive</Link>
      </div>
    </div>
  </section>;
}

/* ─── Act V ─────────────────────────────────────────────────────────────── */
export function ActPassage() {
  return <section className="eh-passage" aria-labelledby="eh-passage-title">
    <div className="eh-passage-inner">
      <span className="eh-kicker">The Listening Room</span>
      <h2 className="eh-passage-title" id="eh-passage-title">Step into the Listening Room — the season’s runway soundtracks, sequenced for the night.</h2>
      <Link to="/" className="eh-passage-cta">Enter the room <ArrowRight aria-hidden /></Link>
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

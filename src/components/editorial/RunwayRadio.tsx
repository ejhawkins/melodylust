// Runway Radio: RUNWAY in light Juana over RADIO in WTF Hammer XXX. On wide screens a white dial is the O of RADIO; on phones
// and upright tablets the word stays whole over a tuner, whose band runs in years. One button wears both faces, and CSS shows
// the one that fits. It and the switcher pick an era, which never starts sound; Play does, through the page's one player.
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { nn, splitWord } from "@/lib/editorial-home";
import { ERAS, ERA_STATUS, BAND, eraLine, eraNote, eraTune, eraTurn, openingEra, turnTo, type Era, type EraState } from "@/lib/runway-radio";
import { usePlayer } from "./EditorialPlayer";

/** The dial's sixty ticks, in degrees. */
const TICKS = Array.from({ length: 60 }, (_, i) => i * 6);
/** Every year on the tuner's band, with how far along it sits. */
const YEARS = Array.from({ length: BAND.to - BAND.from + 1 }, (_, i) => ({ year: BAND.from + i, x: `${(i / (BAND.to - BAND.from)) * 100}%` }));

/** One line of the title, a span per letter so they can brighten one after another. */
const Letters = ({ word, from = 0 }: { word: string; from?: number }) => <>{[...word].map((l, i) => <span key={i} className="eh-radio-l" style={{ transitionDelay: `${(from + i) * 70}ms` }}>{l}</span>)}</>;

/** Both lines of the title run the exact width of the column, ink to ink, so CSS needs each line's width in ems. It starts
 *  from the two faces' own widths; these are measured, in case another face is standing in. */
function useTitleFit() {
  const stage = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<CSSProperties>();
  useEffect(() => {
    let gone = false;
    const wide = window.matchMedia?.("(min-width: 1024px)"), phone = window.matchMedia?.("(max-width: 767.98px)"); // the title sets differently on each
    const measure = () => {
      const [run, radi] = [...(stage.current?.querySelectorAll<HTMLElement>(".eh-radio-word") ?? [])];
      const [top, low] = [...(run?.querySelectorAll<HTMLElement>(".eh-radio-half") ?? [])];
      if (gone || !run || !radi || !top || !low || !run.getBoundingClientRect().width) return; // nothing is laid out
      const pen = Object.assign(document.createElement("canvas"), { width: 800, height: 560 }).getContext("2d", { willReadFrequently: true });
      if (!pen) return;
      const ems = (el: HTMLElement) => el.getBoundingClientRect().width / parseFloat(getComputedStyle(el).fontSize);
      /** The empty space a letter keeps on its left and right, in ems, read off the drawn letter: Safari's measureText
       *  leaves that space out, which would push both lines off the left edge. */
      const space = (letter: string, el: HTMLElement) => {
        const { fontFamily, fontWeight } = getComputedStyle(el);
        const { width, height } = pen.canvas, size = 400, x = 100;
        pen.font = `${fontWeight} ${size}px ${fontFamily}`;
        pen.clearRect(0, 0, width, height);
        pen.fillText(letter, x, 430);
        const { data } = pen.getImageData(0, 0, width, height);
        let left = width, right = 0;
        for (let i = 3; i < data.length; i += 4) if (data[i]! > 127) { const col = ((i - 3) / 4) % width; left = Math.min(left, col); right = Math.max(right, col + 1); }
        return right ? [(left - x) / size, (x + pen.measureText(letter).width - right) / size] as const : [0, 0] as const;
      };
      const [runIn] = space("R", run), [, runOut] = space("Y", run), [, topOut] = space("N", run), [lowIn] = space("W", run), [radiIn] = space("R", radi);
      const radiOut = space(wide?.matches ? "I" : "O", radi)[1]; // the dial is the O on wide screens
      setFit({ "--run-in": runIn, "--run-ems": ems(run) - runIn - runOut, "--top-ems": ems(top) - runIn - topOut, "--low-in": lowIn, "--low-ems": ems(low) - lowIn - runOut, "--radi-in": radiIn, "--radi-ems": ems(radi) - radiIn - radiOut } as CSSProperties);
    };
    measure();
    void document.fonts?.ready.then(measure);
    for (const size of [wide, phone]) size?.addEventListener("change", measure);
    return () => { gone = true; for (const size of [wide, phone]) size?.removeEventListener("change", measure); };
  }, []);
  return [stage, fit] as const;
}

export function RunwayRadio({ eras = ERAS }: { eras?: readonly Era[] }) {
  const player = usePlayer();
  const [stage, fit] = useTitleFit();
  const root = useRef<HTMLElement>(null);
  const [waiting, setWaiting] = useState(false); // below the fold: the letters stay dim until the section is reached
  const [at, setAt] = useState(() => openingEra(eras));
  const [turn, setTurn] = useState(() => eraTurn(openingEra(eras), eras.length));
  const marks = new Set(eras.map((_, i) => eraTurn(i, eras.length)));
  const era = eras[at]!;
  const loaded = player.era === era.tracks;
  const state: EraState = !era.tracks.length ? "none" : !loaded ? "ready" : player.playing ? "playing" : player.positionMs > 0 ? "paused" : "ready";
  const words = era.name.split("-"); // Post-Punk stacks on the tuner, a word to a line; its hyphen is spoken in the label
  const stacked = words.length === 2;
  const [first, rest] = stacked ? words : splitWord(era.name);
  const following = eras[(at + 1) % eras.length]!;

  useEffect(() => {
    if (!root.current || typeof IntersectionObserver === "undefined") return;
    let first = true;
    const io = new IntersectionObserver(([entry]) => {
      const here = entry!.isIntersecting;
      if (first) setWaiting(!here); else if (here) setWaiting(false);
      first = false;
      if (here) io.disconnect();
    }, { threshold: 0.2 });
    io.observe(root.current);
    return () => io.disconnect();
  }, []);

  const choose = (i: number) => { setAt(i); setTurn(t => turnTo(t, eraTurn(i, eras.length))); };

  return <section ref={root} className="eh-radio" aria-labelledby="eh-radio-title" data-waiting={waiting} data-state={state}>
    <div className="eh-act eh-radio-act">
      <div className="eh-radio-top">
        <Link to="/radio" className="eh-radio-tune" aria-label="Tune in to all ten Radio stations">Tune in <ArrowRight aria-hidden /></Link>
        <p className="eh-radio-status"><span className="eh-radio-dot" aria-hidden /><span role="status">{ERA_STATUS[state]}</span></p>
      </div>

      <h2 id="eh-radio-title" className="sr-only">Runway Radio</h2>
      <div ref={stage} className="eh-radio-stage" style={fit}>
        <p className="eh-radio-word eh-radio-runway" aria-hidden><span className="eh-radio-half"><Letters word="RUN" /></span><span className="eh-radio-half"><Letters word="WAY" from={3} /></span></p>
        <p className="eh-radio-word eh-radio-radi" aria-hidden><Letters word="RADI" from={3} /><span className="eh-radio-l eh-radio-oh" style={{ transitionDelay: "490ms" }}>O</span></p>
        <Button variant="edDial" size="none" className="eh-radio-tuner" onClick={() => choose((at + 1) % eras.length)}
          aria-label={`${era.name}, ${era.place}, ${nn(at + 1)} / ${nn(eras.length)}. Tune to the next era, ${following.label}`}>
          <svg className="eh-radio-face" viewBox="-100 -100 200 200" aria-hidden>
            {TICKS.map(t => <line key={t} className="eh-radio-tick" data-era={marks.has(t)} y1={-94} y2={marks.has(t) ? -80 : t % 30 ? -88 : -84} transform={`rotate(${t})`} />)}
            <g className="eh-radio-hand" style={{ transform: `rotate(${turn}deg)` }}><line y1={24} y2={-54} /><circle r={5.5} /></g>
          </svg>
          <span key={era.name} className="eh-radio-on" data-stacked={stacked}><b>{first}<em>{rest}</em></b><i>{era.place}</i></span>
          <span className="eh-radio-count">{nn(at + 1)} / {nn(eras.length)}</span>
          <span className="eh-radio-band" style={{ "--tune": eraTune(era) } as CSSProperties} aria-hidden>
            <svg>{YEARS.map(({ year, x }) => <g key={year}>
              <line x1={x} x2={x} y1={year % 5 ? 32 : 24} y2={44} />
              {year % 5 ? null : <text x={x} y={11} textAnchor={year === BAND.from ? "start" : year === BAND.to ? "end" : "middle"}>{year}</text>}
            </g>)}</svg>
            <span className="eh-radio-needle"><i /></span>
          </span>
        </Button>
      </div>
      <p key={era.name} className="eh-radio-line">{eraLine(at, eras)}</p>

      <div className="eh-radio-controls">
        <Button variant="edEraPlay" size="none" className="eh-radio-play" aria-disabled={state === "none"} aria-describedby="eh-radio-note"
          aria-label={state === "none" ? `Nothing to play yet for ${era.label}` : state === "playing" ? `Pause ${era.label}` : `Play selected era, ${era.label}`}
          onClick={() => { if (state !== "none") player.playEra(era.tracks); }}>
          <span className="eh-radio-disc">{state === "playing" ? <Pause aria-hidden /> : <Play aria-hidden />}</span>
          <span>{state === "none" ? "Nothing to play yet" : state === "playing" ? "Pause" : "Play selected era"}</span>
        </Button>
        <div className="eh-radio-eras" role="group" aria-label="Choose an era">
          {eras.map((e, i) => <Button key={e.name} variant="edEra" size="none" className="eh-radio-era" aria-pressed={i === at} onClick={() => choose(i)}><span>{e.label}</span></Button>)}
        </div>
      </div>
      <p id="eh-radio-note" className="eh-radio-note">{loaded && player.blocked
        ? <>Spotify didn’t start here. <a href={player.track.link} target="_blank" rel="noopener noreferrer">Open “{player.track.title}” in Spotify</a></>
        : eraNote(era, state, loaded ? player.track : undefined)}</p>
    </div>
  </section>;
}

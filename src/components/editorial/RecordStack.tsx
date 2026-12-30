// The record stack under the masthead: the player's queue as two diagonal runs of sleeves, with one record pulled out
// between them. Hovering a run flips through it like a crate; swiping drags it along; tapping a sleeve pulls it out and plays it. The sleeves are
// a pointer shortcut; the play button and house list do the same by keyboard.
import { useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink, Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { flipDelay, housesOf, ringItem, ringStep, smallCover, splitWord, swipeRest } from "@/lib/editorial-home";
import { useRunwayPlayer } from "./EditorialPlayer";

/** Sleeves drawn on each side. The queue repeats to fill the run, so the far ends are always out of frame. */
const SIDE = 62;

/** Where the pointer sits across the run, -1 (left edge) to 1 (right edge), when it's over a sleeve; otherwise null. */
function reachOf(e: React.PointerEvent<HTMLElement>): number | null {
  if (e.pointerType !== "mouse" || !(e.target as Element).closest(".eh-sleeve")) return null;
  const box = e.currentTarget.getBoundingClientRect();
  return ((e.clientX - box.left) / box.width) * 2 - 1;
}

/** How far a finger travels to turn one record: a share of the stack's width, so a phone-wide swipe passes about a dozen. */
const pitchOf = (run: HTMLElement) => Math.min(44, run.clientWidth * 0.07);

type Drag = { id: number; x: number; y: number; from: number; pitch: number; live: boolean; lastX: number; lastT: number; speed: number };

export function RecordStack() {
  const { queue, index, playing, blocked, play } = useRunwayPlayer();
  const size = queue.length;
  const houses = useMemo(() => housesOf(queue), [queue]);
  // An ever-running position rather than the queue index, so sleeves keep their identity and slide the short way round.
  // It's a whole number at rest and a fraction while a finger is dragging the stack.
  const [pos, setAt] = useState(index);
  const at = Math.round(pos);
  const [dragging, setDragging] = useState(false);
  // A new track in the player pulls its record out; otherwise the reader is free to flip elsewhere.
  const [loaded, setLoaded] = useState(index);
  if (loaded !== index) { setLoaded(index); setAt(at + ringStep(at, index, size)); }
  const out = ringItem(at, size);
  const record = queue[out]!;
  const sounding = playing && out === index;

  // Hover flips one record at a time toward the run under the pointer, quicker the further out it is.
  const reach = useRef<number | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const stop = () => { reach.current = null; window.clearTimeout(timer.current); timer.current = undefined; };
  const flip = () => {
    const pace = reach.current === null ? null : flipDelay(reach.current);
    if (pace === null) { timer.current = undefined; return; }
    setAt(a => a + Math.sign(reach.current!));
    timer.current = window.setTimeout(flip, pace);
  };
  const hover = (e: React.PointerEvent<HTMLElement>) => {
    if (e.buttons || drag.current?.live || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    reach.current = reachOf(e);
    if (reach.current !== null && timer.current === undefined) timer.current = window.setTimeout(flip, 120);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);

  // The press picks the sleeve, not the release: the run may still be sliding under the pointer.
  const pressed = useRef<number | null>(null);
  const drag = useRef<Drag | null>(null);
  const press = (e: React.PointerEvent<HTMLElement>) => {
    if (drag.current?.live || e.button !== 0) return;
    stop();
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, from: at, pitch: pitchOf(e.currentTarget), live: false, lastX: e.clientX, lastT: e.timeStamp, speed: 0 };
    const slot = (e.target as Element).closest<HTMLElement>(".eh-sleeve")?.dataset["slot"];
    pressed.current = slot === undefined ? null : Number(slot);
  };
  /** Follows the finger once it's clearly going sideways. A swipe browses; only a tap plays. */
  const move = (e: React.PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) { hover(e); return; }
    if (!d.live) {
      if (!e.buttons) { drag.current = null; return; }
      const dx = Math.abs(e.clientX - d.x);
      if (dx < 6 || dx < Math.abs(e.clientY - d.y)) return;
      d.live = true;
      d.x = d.lastX = e.clientX;
      pressed.current = null;
      e.currentTarget.setPointerCapture(e.pointerId);
      setDragging(true);
    }
    const dt = e.timeStamp - d.lastT;
    if (dt > 0) { d.speed = d.speed * 0.6 + ((d.lastX - e.clientX) / d.pitch / dt) * 0.4; d.lastX = e.clientX; d.lastT = e.timeStamp; }
    setAt(d.from + (d.x - e.clientX) / d.pitch);
  };
  const release = (e: React.PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (!d.live) return;
    // A finger that paused before lifting has no flick left in it.
    const speed = e.type === "pointercancel" || e.timeStamp - d.lastT > 80 ? 0 : d.speed;
    setDragging(false);
    setAt(swipeRest(d.from + (d.x - d.lastX) / d.pitch, speed, d.from));
  };
  /** Pulls out the record at a running position and plays it; the record already out pauses and resumes. */
  const pull = (slot: number) => {
    const song = ringItem(slot, size);
    setAt(slot);
    if (slot === at || song !== index || !playing) play(song);
  };

  return <section className="eh-stack" aria-label="The runway records">
    <div className="eh-stack-run" aria-hidden="true" data-dragging={dragging} style={{ "--at": pos } as React.CSSProperties}
      onPointerMove={move} onPointerLeave={stop} onPointerDown={press} onPointerUp={release} onPointerCancel={release}
      onClick={() => { if (pressed.current !== null) pull(pressed.current); pressed.current = null; }}>
      {Array.from({ length: SIDE * 2 + 1 }, (_, i) => {
        const slot = at - SIDE + i;
        const away = slot - at;
        const art = smallCover(queue[ringItem(slot, size)]!.art);
        return <div key={slot} className="eh-sleeve" data-slot={slot} data-out={away === 0} data-playing={away === 0 && sounding}
          style={{ "--slot": slot, zIndex: SIDE - away } as React.CSSProperties}>
          <div className="eh-sleeve-face">
            {away === 0 && <span className="eh-sleeve-disc"><span>{art && <img src={art} alt="" width={300} height={300} />}</span></span>}
            {art ? <img className="eh-sleeve-art" src={art} alt="" width={300} height={300} draggable={false} /> : <span className="eh-sleeve-art" />}
          </div>
        </div>;
      })}
    </div>
    <div className="eh-stack-now">
      <Button variant="edPlay" size="roundLg" data-playing={sounding} aria-label={sounding ? `Pause ${record.title}` : `Play ${record.title} by ${record.artist}`} onClick={() => play(out)}>
        {sounding ? <Pause aria-hidden /> : <Play aria-hidden />}
      </Button>
      <p><b>{record.title}</b><span>{record.artist}</span><span>{record.house} · {record.show}</span>
        {blocked && out === index && <a className="eh-dock-link" href={record.link} target="_blank" rel="noopener noreferrer">Play on Spotify <ExternalLink aria-hidden /></a>}</p>
    </div>
    <ul className="eh-stack-houses" role="list" aria-label="Records by house">
      {houses.map((h, i) => { const [first, rest] = splitWord(h.house, i % 2 ? 0.3 : 0.5); return <li key={h.house}>
        <button type="button" aria-current={h.house === record.house ? "true" : undefined} aria-label={`Play the first ${h.house} record, ${h.count} in the stack`}
          onClick={() => { if (h.house !== record.house) pull(at + ringStep(at, h.first, size)); }}>
          <span>{first}</span><span>{rest}</span><sup aria-hidden>{h.count}</sup>
        </button>
      </li>; })}
    </ul>
  </section>;
}

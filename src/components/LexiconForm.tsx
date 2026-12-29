import { useEffect, useId, useMemo, useRef, useState } from "react";
import { blend, reachPath, type GenreWeights } from "@/lib/genre-shapes";
import { prefersReducedMotion } from "@/components/useRoomMotion";
import { cn } from "@/lib/utils";

const MORPH_MS = 900;
const ease = (t: number) => 1 - (1 - t) ** 3;

/** The blended outline, easing from one blend to the next when the genres change. Reduced motion changes it at once. */
function useOutline(genres: GenreWeights): string {
  const to = useMemo(() => blend(genres), [genres]);
  const [reaches, setReaches] = useState(to);
  const shown = useRef(to);
  useEffect(() => {
    const from = shown.current;
    if (from === to) return;
    const show = (next: number[]) => { shown.current = next; setReaches(next); };
    if (prefersReducedMotion()) { show(to); return; }
    let frame = 0, start = 0;
    const tick = (now: number) => {
      start ||= now;
      const t = Math.min(1, (now - start) / MORPH_MS), k = ease(t);
      show(t === 1 ? to : to.map((r, i) => (from[i] ?? r) + (r - (from[i] ?? r)) * k));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [to]);
  return useMemo(() => reachPath(reaches, 200, 200, 184), [reaches]);
}

/** Genres in the shape lexicon (src/lib/genre-shapes.ts), cast as one molded form: raised, lit from the top left, with the
 *  same shape pressed into its middle. Its material is three colours set in CSS (--mold, --mold-light, --mold-shade).
 *  Decorative: whatever holds it names the shape. */
export function LexiconForm({ genres, className }: { genres: GenreWeights; className?: string }) {
  const id = `lex${useId().replace(/\W/g, "")}`;
  const d = useOutline(genres);
  const soft = `url(#${id}-soft)`, clip = `url(#${id}-clip)`;
  return (
    <svg className={cn("lex-form", className)} viewBox="0 0 400 400" aria-hidden="true">
      <defs>
        <clipPath id={`${id}-clip`}><path d={d} /></clipPath>
        <filter id={`${id}-soft`} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="13" /></filter>
        <filter id={`${id}-rim`} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.5" /></filter>
      </defs>
      <path d={d} className="lex-shade" opacity=".7" transform="translate(9 16)" filter={soft} />
      <g clipPath={clip}>
        <path d={d} className="lex-body" />
        <g filter={soft} fill="none" strokeLinejoin="round">
          <path d={d} className="lex-light-line" strokeWidth="38" opacity=".75" transform="translate(9 11)" />
          <path d={d} className="lex-shade-line" strokeWidth="46" transform="translate(-13 -16)" />
        </g>
        <path d={d} className="lex-light-line" fill="none" strokeWidth="5" opacity=".8" transform="translate(2 3)" filter={`url(#${id}-rim)`} />
      </g>
      {/* Pressed in: the light falls the other way. */}
      <g transform="translate(200 200) scale(.5) translate(-200 -200)">
        <g clipPath={clip}>
          <path d={d} className="lex-body" />
          <g filter={soft} fill="none" strokeLinejoin="round">
            <path d={d} className="lex-light-line" strokeWidth="34" opacity=".7" transform="translate(-14 -17)" />
            <path d={d} className="lex-shade-line" strokeWidth="60" transform="translate(16 20)" />
          </g>
        </g>
      </g>
    </svg>
  );
}

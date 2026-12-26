// Stylust's pictures, all drawn in type because the journal owns no photographs of the clothes: an outfit hanging from a rail, and
// one square per piece to shop. Both are decorative; the names beside them say the same thing. Still by default, styles.css
// adds the motion, and only while the drawing is on screen.
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { fillSquare, guessEms, hangRail, pieceWord, RAIL, railFace, type DeskPiece, type Face } from "@/lib/stylust-desk";

const FAMILY: Record<Face, string> = { xxx: "--font-hammer-xxx", serif: "--font-juana", hammer: "--font-hammer" };

/** The true width of each word in its own face, in ems: a guess until the fonts are in, then measured letter by letter. */
function useEms(words: readonly { word: string; face: Face }[]) {
  const ref = useRef<HTMLDivElement>(null);
  const [ems, setEms] = useState<number[] | null>(null);
  const key = words.map(w => `${w.face}:${w.word}`).join("|");
  useEffect(() => {
    let current = true;
    setEms(null);
    const style = ref.current && getComputedStyle(ref.current);
    const font = (face: Face) => `${face === "serif" ? 300 : 400} 200px ${style?.getPropertyValue(FAMILY[face]) || "serif"}`;
    const measure = () => {
      const pen = document.createElement("canvas").getContext?.("2d");
      if (!current || !pen) return;
      setEms(words.map(({ word, face }) => {
        pen.font = font(face);
        return [...word.toUpperCase()].reduce((sum, ch) => sum + pen.measureText(ch).width, 0) / 200 || guessEms(word, face);
      }));
    };
    // Ask for the faces by name: "fonts ready" can come and go before these words have asked for theirs.
    if (document.fonts?.load) Promise.all(words.map(w => document.fonts.load(font(w.face), w.word.toUpperCase()))).then(measure, () => {});
    return () => { current = false; };
  }, [key]);
  return { ref, ems: ems?.length === words.length ? ems : words.map(w => guessEms(w.word, w.face)) };
}

/** Marks a drawing live while any of it is on screen, so nothing moves out of sight. */
function useLive(ref: React.RefObject<HTMLElement | null>) {
  const [live, setLive] = useState(false);
  useEffect(() => {
    if (!ref.current || typeof IntersectionObserver === "undefined") return;
    const seen = new IntersectionObserver(([entry]) => setLive(!!entry?.isIntersecting));
    seen.observe(ref.current);
    return () => seen.disconnect();
  }, [ref]);
  return live;
}

/** The outfit on a rail: every piece a word, hung by its own hanger. `from` carries the change of faces on from the rail before. */
export function OutfitRail({ pieces, from = 0 }: { pieces: readonly DeskPiece[]; from?: number }) {
  const words = pieces.slice(0, 5).map((p, i) => ({ word: pieceWord(p.name).word, face: railFace(i + from) }));
  const { ref, ems } = useEms(words);
  const live = useLive(ref);
  const { length, words: hung } = hangRail(ems);
  return <div ref={ref} className="sd-rail" data-live={live} aria-hidden="true">
    <svg viewBox={`0 0 ${RAIL.width} ${RAIL.height}`}>
      <line x1={0} x2={RAIL.width} y1={RAIL.bar} y2={RAIL.bar} />
      {hung.map((at, i) => {
        const mid = at.x + at.wide / 2, half = Math.max(at.wide / 2, 34);
        return <g key={`${words[i]!.word}${i}`} className="sd-hung" style={{ "--i": i, transformOrigin: `${mid}px ${RAIL.bar}px` } as CSSProperties}>
          <path d={`M${mid - 9} ${RAIL.bar + 3}a9 9 0 1 1 13 8q-4 3-4 10v5L${mid - half} ${RAIL.top - 14}H${mid + half}L${mid} ${RAIL.bar + 26}`} />
          <text data-face={words[i]!.face} transform={`translate(${at.x} ${RAIL.top}) rotate(90)`} fontSize={at.size}>
            {[...words[i]!.word.toUpperCase()].map((ch, n) => <tspan key={n}>{ch}</tspan>)}
          </text>
        </g>;
      })}
    </svg>
  </div>;
}

/** One piece as a square of moving type. It moves the way it would be worn: shoes bounce, bags and earrings swing, hems rise,
 *  jackets ripple. */
export function PieceType({ name, tone, no }: { name: string; tone: number; no: string }) {
  const { word, kind, move } = pieceWord(name);
  const face: Face = word.length < 4 ? "hammer" : "xxx";
  const { ref, ems } = useEms([{ word, face }]);
  const live = useLive(ref);
  const { size, rows, cap, gap, stretch } = fillSquare(ems[0]!);
  return <div ref={ref} className="sd-type" data-move={move} data-tone={tone % 3} data-live={live} aria-hidden="true">
    <span className="sd-type-kind">{kind || no}</span>
    {Array.from({ length: rows }, (_, row) => <span key={row} className="sd-type-word" data-face={face}
      style={{ fontSize: `${size}cqi`, bottom: `${6 + row * (cap * stretch + gap)}cqi`, "--st": stretch } as CSSProperties}>
      {[...word].map((ch, i) => <span key={i} style={{ "--i": i + row * 2 } as CSSProperties}>{ch}</span>)}
    </span>)}
  </div>;
}

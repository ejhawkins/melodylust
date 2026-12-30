// Stylust's desk: the search's answers as one kind of idea, and an outfit drawn as words on a clothes rail.
// Pure, so it is tested without a browser or a key.
import type { AIStyleSuggestion } from "./ai-style";
import type { RankedArtistLook, StyleReason } from "./artist-style";
import { pieceMove, pieceTitle, type PosterMove } from "./want-posters";

export type DeskPiece = { name: string; detail: string };
export type DeskIdea = {
  id: string; label: string; title: string; why: string; caveat: string;
  pieces: DeskPiece[];
  quote?: { text: string; title: string; url: string }; inspiration?: { title: string; publication: string; url: string };
  reasons?: StyleReason[];
};

/** The AI's ideas, each saying what it rests on. */
export const ideasFromAI = (artist: string, suggestions: readonly AIStyleSuggestion[]): DeskIdea[] => suggestions.map(s => ({
  id: s.title, title: s.title, why: s.why,
  label: s.basis === "evidence" ? "From the articles" : s.inspiration ? `After ${s.inspiration.publication}` : "Creative idea",
  caveat: s.basis === "evidence" ? "Styled by AI from the quoted line. The outfit itself is a suggestion."
    : `An AI styling interpretation, not what ${artist} wore.`,
  pieces: s.pieces.map(p => ({ name: p.brand ? `${p.brand} ${p.item}` : p.item, detail: p.note })),
  ...(s.source ? { quote: { text: s.source.quote, title: s.source.title, url: s.source.url } } : {}),
  ...(s.inspiration ? { inspiration: s.inspiration } : {}),
}));

/** The rule-based outfits, on show unless the stylist is asked. */
export const ideasFromLooks = (looks: readonly RankedArtistLook[]): DeskIdea[] => looks.map(l => ({
  id: l.id, title: l.title, why: l.direction, label: "Editorial suggestion", caveat: "A styling interpretation, not a documented outfit.",
  pieces: l.pieces, reasons: l.reasons,
}));

/** What the desk shows before anyone searches: one worked example, and two of the journal's own stories. */
export const STARTER = {
  name: "Sade", stories: [10, 7],
  idea: {
    id: "starter", label: "After-hours tailoring", title: "Quiet rhythm, sharp lines.", why: "", caveat: "A styling interpretation, not a documented outfit.",
    pieces: [
      { name: "The fluid blazer", detail: "Black, long, softly cut" }, { name: "Ivory shirt", detail: "Open at the neck" },
      { name: "Pleated trousers", detail: "High waist, full leg" }, { name: "Sculptural earrings", detail: "Polished gold, a little oversized" },
    ],
  } satisfies DeskIdea,
};
export const STARTERS = ["Sade", "Post-punk", "Kali Uchis"] as const;
/** Typed into the empty search box by turns. Each one is covered by an article in the collection (data/articles-tracker.csv). */
export const SAMPLES = ["Usher in McQueen", "Charli XCX", "Janelle Monáe in Thom Browne", "Bad Bunny", "Olivia Rodrigo", "Kid Cudi"] as const;

/** A piece as type: the garment itself set big, what kind it is set small. "The fluid blazer" is "blazer", "fluid". */
export function pieceWord(name: string): { word: string; kind: string; move: PosterMove } {
  const title = pieceTitle(name.replace(/,(?=\s)/g, "")).replace(/^the\s+/i, ""); // "Braided, hand-beaded halo" is a halo
  const words = title.split(" ");
  const word = words.pop() ?? title;
  return { word, kind: words.join(" "), move: pieceMove(title, name.length) };
}

export type Face = "xxx" | "serif" | "hammer";
/** Rough width of a capital in each face, in ems: the first paint, before the real letters are measured. */
const CAP_EMS: Record<Face, number> = { xxx: 0.235, serif: 0.7, hammer: 0.45 };
export const guessEms = (word: string, face: Face) => Math.max(1, word.length) * CAP_EMS[face];
/** Heavy, light, heavy, wide: neighbours on the rail never share a face. */
export const railFace = (i: number): Face => (["xxx", "serif", "xxx", "hammer"] as const)[i % 4]!;

/** Fills a square with one word: as wide as the square allows, then twice over if it is a long, low one, and stretched (never
 *  past half again) until every square is equally full. Sizes are in hundredths of the square's width. */
export function fillSquare(ems: number) {
  const size = Math.min(88 / ems, 118), cap = size * 0.7, tall = 78, gap = 4;
  const rows = cap < 40 ? 2 : 1;
  return { size, rows, cap, gap, stretch: Math.min(1.5, Math.max(1, (tall - gap * (rows - 1)) / (rows * cap))) };
}

export const RAIL = { width: 1000, height: 520, pad: 48, bar: 44, top: 128, foot: 40, cap: 0.7 };
export type Hung = { x: number; wide: number; size: number };
/** Hangs words down a rail. Each runs the same length, so tops and hems line up; the first and last sit flush with the
 *  margins, except one or two pieces, which hang evenly spaced. A crowded rail shortens every word together so none touch. */
export function hangRail(ems: readonly number[]): { length: number; words: Hung[] } {
  const room = RAIL.width - RAIL.pad * 2, minGap = 28;
  const perUnit = ems.reduce((sum, e) => sum + RAIL.cap / e, 0); // total width of the words, per unit of length
  const length = Math.min(RAIL.height - RAIL.top - RAIL.foot, (room - minGap * Math.max(0, ems.length - 1)) / perUnit);
  const wides = ems.map(e => (RAIL.cap * length) / e);
  const words = wides.reduce((a, b) => a + b, 0), few = ems.length < 3;
  const gap = few ? (RAIL.width - words) / (ems.length + 1) : (room - words) / (ems.length - 1);
  let x = few ? gap : RAIL.pad;
  return { length, words: ems.map((e, i) => { const at = { x, wide: wides[i]!, size: length / e }; x += wides[i]! + gap; return at; }) };
}

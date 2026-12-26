// The Want List's stylist's checklist: what the usual Stylust search found for every artist on the reader's list, sorted into
// one sheet by department. Client-safe and pure; the searching itself is in components/editorial/StylistChecklist.
import { CATEGORIES, type Category, type WardrobePiece } from "./wardrobe";

export type Ask = { artist: string; songs: string[] };
export type Pull = Ask & {
  step: "waiting" | "searching" | "reading" | "done";
  /** Why the live magazine search didn't run, if it didn't. */
  trouble: "limited" | "unavailable" | null;
  pieces: WardrobePiece[];
  /** Which of the reader's songs an article is about, by its address. */
  heard: Record<string, string>;
};
/** `wish` is the name it is saved under: two dresses worn by the same artist are told apart by their designer. */
export type ChecklistPiece = WardrobePiece & { artist: string; song: string | null; wish: string };
export type Department = { category: Category; pieces: ChecklistPiece[] };

const fold = (value: string) => value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[’‘]/g, "'").toLowerCase().replace(/\s+/g, " ").trim();

/** One search per artist, however many of their songs are on the list. */
export function askFor(rows: readonly { artist: string; song: string }[]): Ask[] {
  const asks: Ask[] = [];
  for (const row of rows) {
    const artist = row.artist.trim(), song = row.song.trim();
    if (!artist) continue;
    let ask = asks.find(a => fold(a.artist) === fold(artist));
    if (!ask) asks.push(ask = { artist, songs: [] });
    if (song && !ask.songs.some(s => fold(s) === fold(song))) ask.songs.push(song);
  }
  return asks;
}

/** The songs articles mention. A one-word title ("Water") has to be written as a title, or any glass of water would count. */
export function heardIn(articles: readonly { url: string; title: string; summary: string }[], songs: readonly string[]): Record<string, string> {
  const heard: Record<string, string> = {};
  for (const { url, title, summary } of articles) {
    const text = `${title} ${summary}`;
    const song = songs.find(s => {
      if (/\s/.test(s)) return fold(text).includes(fold(s));
      const word = (s.charAt(0).toUpperCase() + s.slice(1)).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return new RegExp(`(?<![\\p{L}\\p{N}])${word}(?![\\p{L}\\p{N}])`, "u").test(text);
    });
    if (song) heard[url] = song;
  }
  return heard;
}

/** Every department with something in it, in the order one dresses. Pieces from coverage of the reader's songs come first, and
 *  artists take turns, so a much-photographed one doesn't push the rest off the sheet. */
export function checklist(pulls: readonly Pull[]): Department[] {
  const racks = pulls.map(pull => pull.pieces.map((piece): ChecklistPiece => {
    const twin = pull.pieces.some(p => p !== piece && fold(p.name) === fold(piece.name));
    return { ...piece, artist: pull.artist, song: pull.heard[piece.source.url] ?? null,
      wish: twin && piece.designer ? `${piece.designer} ${piece.name.charAt(0).toLowerCase()}${piece.name.slice(1)}` : piece.name };
  }));
  return CATEGORIES.map(category => {
    const lines = racks.map(rack => rack.filter(p => p.category === category).sort((a, b) => Number(!!b.song) - Number(!!a.song)));
    const longest = Math.max(0, ...lines.map(l => l.length));
    return { category, pieces: Array.from({ length: longest }, (_, i) => lines.flatMap(l => l[i] ?? [])).flat() };
  }).filter(d => d.pieces.length > 0);
}

/** What hangs on the rail: the reader's ticked pieces, or one from each department until something is ticked. */
export const onRail = (sheet: readonly Department[], ticked: (piece: ChecklistPiece) => boolean): ChecklistPiece[] => {
  const chosen = sheet.flatMap(d => d.pieces).filter(ticked);
  return (chosen.length ? chosen : sheet.flatMap(d => d.pieces.slice(0, 1))).slice(0, 4);
};

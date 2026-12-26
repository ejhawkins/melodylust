// The clothes an article describes, in the collection's own words. Nothing is inferred: a piece is shown only when its line
// names the searched artist, or when the whole article is about them and the line isn't about somebody else.
import { articleItems } from "./article-items";

export type ArticlePiece = { name: string; detail: string; source: { title: string; publication: string; url: string } };
type Source = { title: string; publication: string; url: string; summary: string };

const fold = (value: string) => value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const WEARING = "(?:wore|wears|wearing|appeared|in|turned|joined|joining|performing|made)";
/** "Lady Gaga appeared in…", "Doechii wore…": the name at the front of a line about someone's clothes. */
const wearer = new RegExp(`(\\p{Lu}[\\p{L}$.'’]*(?: \\p{Lu}[\\p{L}$.'’]*)*) ${WEARING}\\b`, "u");
/** Somebody else getting dressed later in the same line: "Doechii wore Westwood and Joy Crookes wore a gown". */
const another = /\p{Lu}[\p{L}$.'’]* (?:wore|wears|wearing|appeared in|joined in)\b/u;
const LEAD = /^(?:and|but|with|from|to|featuring|spotlighting|including|highlighting|detailing|citing|special guest)\s+/i;

/** A summary's lines, cut where the subject can change. A colon or dash opens a list, so what follows stands on its own. */
const lines = (summary: string) => summary
  .split(/(?<!\b(?:Dr|Mr|Mrs|Ms|St|Co))[.;:](?=\s|$)|\s*—\s*|,\s+(?=(?:and|an?|the|as well as|finished|featuring|spotlighting|including|citing)\s)|,\s+(?=\p{Lu}[^,]*\b(?:in|wore)\b)|\s+(?:alongside|while|as well as)\s+/u)
  .map(line => line.trim()).filter(Boolean);

/** One line, cut down to the part about the garment that starts at `at`. */
function tidy(line: string, at: number) {
  let from = 0, to = line.length;
  if (to > 90) {
    const next = line.indexOf(", ", at);
    if (next > 0) to = next;
    if (to > 110) from = Math.max(line.lastIndexOf(", ", at) + 2, line.lastIndexOf(" to ", at) + 4, 0);
    if (from <= 4) from = 0;
  }
  let text = line.slice(from, to);
  while (LEAD.test(text)) text = text.replace(LEAD, "");
  if (text.length > 130) text = `${text.slice(0, 130).replace(/[\s,]+\S*$/, "")}…`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** The pieces the articles describe, best first: lines that name the artist, then lines from articles about them.
 *  `artist` is null for a song, genre or scene, where every described piece counts. */
export function articlePieces(articles: readonly Source[], artist: string | null, limit = 4): ArticlePiece[] {
  const name = artist && fold(artist);
  const found: (ArticlePiece & { named: boolean })[] = [];
  for (const { title, publication, url, summary } of articles) {
    const about = !name || fold(title).includes(name);
    for (const line of lines(summary)) {
      // Only what comes after the artist's name is theirs: "Diana Ross's gold coat … and Usher" is not Usher's coat.
      const start = name ? fold(line).indexOf(name) : -1;
      const named = start >= 0;
      for (const item of articleItems(named ? line.slice(start) : line, 2)) {
        const at = line.toLowerCase().indexOf(item.split(" ").at(-1)!, Math.max(0, start));
        if (named && another.test(line.slice(start + name!.length, at))) continue;
        if (!named && (!about || (name && wearer.test(line.slice(0, at))))) continue;
        found.push({ name: item, detail: tidy(line, at), source: { title, publication, url }, named });
      }
    }
  }
  return found.sort((a, b) => Number(b.named) - Number(a.named))
    .filter((piece, i, all) => all.findIndex(p => p.name === piece.name) === i)
    .slice(0, limit).map(({ named: _, ...piece }) => piece);
}

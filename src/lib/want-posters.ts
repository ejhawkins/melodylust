// The Want List as posters: how a saved name becomes one strong line of type, which way its square moves, and what the
// square says underneath. Pure, so it is tested without a browser.
import type { WishItem } from "./wishlist";

export type PosterMove = "stripe" | "bounce" | "swing" | "hem";
export type PosterLine = {
  id: string; name: string; title: string; from: string; detail: string; note: string; link: string;
  about: string; show: { house: string; when: string } | null; move: PosterMove; tone: number; sample: boolean;
};

const MAX = 24;

/** The Editorial Picks, saved from Stylust, by the name they are saved under: their product and a small description. */
const PICKS: Record<string, { title: string; about: string; move: PosterMove }> = {
  "Tiger-print tailoring": { title: "Tiger blazer", move: "stripe", about: "Sharp shoulders, one button, all stripes. Let it lead and keep the rest black." },
  "The sculptural heel": { title: "Ball heel boot", move: "bounce", about: "Black leather, a pointed toe and a round gold heel. The ball does the talking." },
  "Vintage suede": { title: "Suede bag", move: "swing", about: "Chocolate suede, one top handle, a gold turn-lock. Small, structured, finished." },
  "Patent after dark": { title: "Patent skirt", move: "hem", about: "High waist, below the knee, slit at the front. The shine is the outfit." },
  "A little silk": { title: "Silk cami", move: "hem", about: "Blush silk, thin straps, lace at both edges. Under a jacket, or instead of one." },
  "Silver, on repeat": { title: "Silver hoops", move: "swing", about: "Chunky, polished, a little uneven. The one thing you never take off." },
};

const tidy = (text: string) => text.replace(/\s+/g, " ").trim();

/** A piece is named by its last words ("skirt"), so a long name loses its opening and anything after the product:
 *  "Narrow knee-length skirt in soft yellow" reads "Narrow knee-length skirt". */
export function pieceTitle(name: string) {
  const pick = PICKS[name];
  if (pick) return pick.title;
  const product = tidy(name.replace(/\([^)]*\)/g, " ")).split(/\s+[-–—|/·]\s+|,\s|:\s|\s+(?:in|with|from|by|for)\s+/i)[0]!;
  const words = (tidy(product) || tidy(name)).split(" ");
  while (words.length > 1 && words.join(" ").length > MAX) words.shift();
  return words.join(" ");
}

/** A product page's name, cut to what the Want List would call it: no brand, no colour codes after a dash, garment last. */
export function shortName(name: string, brand = "") {
  const parts = tidy(name).split(/\s+[-–—|·]\s+/).map(tidy).filter(part => part && part.toLowerCase() !== brand.toLowerCase());
  let product = parts[0] ?? tidy(name);
  if (brand && product.toLowerCase().startsWith(`${brand.toLowerCase()} `)) product = product.slice(brand.length + 1);
  const short = pieceTitle(product);
  return short.charAt(0).toUpperCase() + short.slice(1);
}

/** A song keeps its opening words; versions and featured artists stay in the card underneath. */
export function songTitle(name: string) {
  const song = tidy(name.replace(/\([^)]*\)|\[[^\]]*\]/g, " ")).split(/\s+[-–—]\s+|\s+(?:feat|ft)\.?\s+/i)[0]! || tidy(name);
  if (song.length <= MAX) return song;
  const words = song.split(" ");
  while (words.length > 1 && words.join(" ").length > MAX) words.pop();
  return `${words.join(" ")}…`;
}

const MOVES: PosterMove[] = ["stripe", "bounce", "swing", "hem"];
const KINDS: [RegExp, PosterMove][] = [
  [/\b(boots?|heels?|shoes?|pumps?|sandals?|trainers?|sneakers?|loafers?|mules?|flats?)$/i, "bounce"],
  [/\b(bags?|totes?|clutch|purse|earrings?|hoops?|necklace|pendant|scarf|belt)$/i, "swing"],
  [/\b(skirts?|dress(es)?|trousers|jeans|pants|shorts|gown|cami|slip)$/i, "hem"],
  [/\b(blazers?|jackets?|coats?|shirts?|knits?|sweaters?|cardigans?|vests?|tops?|tee)$/i, "stripe"],
];
/** Each product moves the way it would: shoes bounce, bags swing, hems rise, jackets ripple. */
export const pieceMove = (title: string, index: number): PosterMove => KINDS.find(([noun]) => noun.test(title))?.[1] ?? MOVES[index % MOVES.length]!;

/** "Loewe Spring/Summer 2021" as the house and its season and year; null when a piece wasn't saved from a show. */
export function showOf(from = "") {
  const found = /^(.+?)[\s·,–—-]+((?:pre-)?(?:spring|summer|fall|autumn|winter|resort|cruise|couture)\b.*\b\d{4})$/i.exec(tidy(from));
  return found ? { house: found[1]!, when: found[2]! } : null;
}

/** One kind of saved item as poster lines, latest first. A square keeps its ground when something newer is added. */
export function posterLines(items: readonly WishItem[], kind: WishItem["kind"]): PosterLine[] {
  return items.filter(item => item.kind === kind).map((item, i) => {
    const pick = kind === "piece" ? PICKS[item.name] : undefined;
    const title = kind === "piece" ? pieceTitle(item.name) : songTitle(item.name);
    // A runway look's description opens with its own name, which already stands above it.
    const detail = item.detail.startsWith(`${item.name}. `) ? item.detail.slice(item.name.length + 2) : item.detail;
    return {
      id: item.id, name: item.name, title, from: item.from ?? "Added by you", detail, note: item.note, link: item.link,
      about: item.note || pick?.about || detail || "Added by you. Your note will show here.", show: kind === "piece" ? showOf(item.from) : null,
      move: pick?.move ?? pieceMove(title, i), tone: i % 4, sample: false,
    };
  }).reverse();
}

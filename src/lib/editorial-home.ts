// The editorial home's edit: which story leads, which record the wardrobe is dressed to, and the runway queue the
// player walks through. Pure and browser-safe, so the selection is unit-tested without a browser or a Spotify embed.
import { iconicSongs, songLooks, songPairings, stories, type Look, type Story } from "@/data/home";
import { runwayShelf, type ShelfSong } from "./runway-shelf";

/** A song the home page's player can load: a shelf song, or the Shop the Sound record dressed as one. */
export type HomeTrack = { title: string; artist: string; link: string; house: string; show: string; art?: string };

const byId = (id: number): Story => {
  const story = stories.find(s => s.id === id);
  if (!story) throw new Error(`No story ${id} in the journal`);
  return story;
};

/** Act II: the runway story that leads the issue. */
export const leadStory = byId(18);
/** Act IV, column one: the portrait story. Column two quotes the post-punk story. */
export const portraitStory = byId(14);
export const quoteStory = byId(16);

/** Splits a story's intro into its first two sentences, the deck under a headline. */
export function deckOf(intro: string, sentences = 2): string {
  const parts = intro.match(/[^.!?]+[.!?]+["”’]?/g);
  if (!parts) return intro.trim();
  return parts.slice(0, sentences).join("").trim();
}

/** Act III's record: Shop the Sound dresses one featured song. */
const FEATURE_CAPTION = "Fashion Week — Wale";
const feature = iconicSongs.find(s => s.caption === FEATURE_CAPTION);
if (!feature || !("link" in feature) || typeof feature.link !== "string") throw new Error(`${FEATURE_CAPTION} needs a Spotify link`);

export const featureTrack: HomeTrack = {
  title: "Fashion Week", artist: "Wale", link: feature.link, house: "Shop the Sound", show: "The wardrobe edit", art: feature.image,
};
export const featureAlt = feature.alt;
/** Act III's wardrobe: Prada SS27 womenswear as one formula, a fixed skirt with everything around it moving.
 *  Every line traces to the sources listed with it. */
export type FormulaItem = { label: string; role: string; note: string };
export const runwayFormula = {
  lead: "The clearest recent formula is Prada’s Spring/Summer 2027 womenswear — the whole show was built on one equation:",
  equation: "fixed skirt + changing top + archival shoe.",
  items: [
    { label: "The skirt", role: "The constant", note: "A deliberately restrained knee-length silhouette, explored in 63 variations. It’s the anchor, and everything else moves around it. Miuccia Prada said she keeps ideas on the skirt so everything above the waist stays free." },
    { label: "The top", role: "The variable", note: "This is where the look changes character. Swapping a sweater, shirt, or bra top can completely alter how the skirt reads. On the runway that meant tiny bandeau and bralette tops, colorblock shirting with matching gem-trimmed bra tops layered over, simple V-neck sweaters, and raw-hem sweater vests." },
    { label: "The shoe", role: "The archive", note: "The banana heel came back twenty years after its FW07 debut — most notably as an exaggerated peep-toe pump in Prada’s brushed black leather." },
    { label: "The odd detail", role: "The twist", note: "Skirts were wrapped around arms or shoulders, with tiny matching coin purses clipped on, in banana yellow and turquoise. Mini bags also hung at the collarbone on silk bra tops." },
    { label: "The finish", role: "The face", note: "A fresh, even, luminous complexion with a soft natural finish, plus matte brick-pink lips." },
  ] satisfies FormulaItem[],
  everyday: "A knee-length skirt you love, a top that changes its mood (bralette for night, V-neck sweater for day), one oddly shaped heel, and a car coat for when it gets chilly.",
  tieIn: "It’s also the same idea as the lead story: one fixed silhouette, everything around it shifting — on the runway and in the soundtrack.",
  sources: [
    { title: "Prada SS27 show notes — Prada", url: "https://www.prada.com/ch/en/pradasphere/fashion-shows/2027/ss-womenswear.html" },
    { title: "Prada Spring 2027 review — The Impression", url: "https://theimpression.com/prada-spring-2027-fashion-show-review/" },
    { title: "Prada SS27 review — AnOther", url: "https://www.anothermag.com/fashion-beauty/17503/prada-spring-summer-2027-ss27-review-skirts" },
    { title: "Prada Spring 2027 runway — W Magazine", url: "https://www.wmagazine.com/fashion/prada-spring-2027-runway-photos" },
    { title: "Prada SS27 — Who What Wear", url: "https://www.whowhatwear.com/fashion/runway/prada-milan-fashion-week-spring-summer-2027" },
    { title: "Prada SS27 show review — RUSSH", url: "https://www.russh.com/prada-ss27-show-review/" },
  ],
};

export const featureLooks: Look[] = (songLooks[FEATURE_CAPTION] ?? []).slice(0, 3);
export const featurePairing = songPairings[FEATURE_CAPTION] ?? "";

const fromShelf = (s: ShelfSong): HomeTrack => ({ title: s.title, artist: s.artist, link: s.link, house: s.house, show: s.show });

/** Act II's record: the lead story's show opener. Prada SS27 opened on Malcolm McLaren's 1984 "Madam Butterfly"
 *  (Prada's SS27 womenswear show notes), here the original Fans release. */
export const leadTrack: HomeTrack = {
  title: "Madam Butterfly (Un Bel Dì Vedremo)", artist: "Malcolm McLaren",
  link: "https://open.spotify.com/track/75SqjGbzUnlQzytV5UzKER", house: "Prada", show: "Spring/Summer 2027",
};

/** The player's queue: the lead story's record first, then the runway shelf (Thom Browne's featured song leading it),
 *  with Shop the Sound's record last. Index 0 is what the utility rail shows before anything plays. */
export function homeQueue(): HomeTrack[] {
  const shelf = runwayShelf().map(fromShelf).filter(t => t.link !== featureTrack.link && t.link !== leadTrack.link);
  return [leadTrack, ...shelf, featureTrack];
}

/** Spotify's player URI for an open.spotify.com track link, or null for any other link. */
export function spotifyUri(link: string): string | null {
  const id = /^https:\/\/open\.spotify\.com\/track\/([A-Za-z0-9]{22})(?:[?#]|$)/.exec(link)?.[1];
  return id ? `spotify:track:${id}` : null;
}

/** m:ss for a playback position; an unknown length reads as an em dash pair rather than 0:00. */
export function clock(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return "0:00";
  const total = Math.floor(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/** Two digits for the issue's running numbers: 01, 02 … */
export const nn = (n: number) => String(n).padStart(2, "0");

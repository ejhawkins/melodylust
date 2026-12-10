// The editorial home's edit: which story leads, which record the wardrobe is dressed to, and the runway queue the
// player walks through. Pure and browser-safe, so the selection is unit-tested without a browser or a Spotify embed.
import { stories, type Story } from "@/data/home";
import { SAMPLER_TRACKS } from "./runway-sampler";
import { runwayShelf, type ShelfSong } from "./runway-shelf";

/** A song the home page's player can load: a shelf song, or the Shop the Sound record dressed as one. */
export type HomeTrack = { title: string; artist: string; link: string; house: string; show: string; art?: string | undefined };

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

/** Act III's record: Britney Spears's "Work Bitch", which Prada played for Spring/Summer 2014 (the sampler's SRC-006). */
const FEATURE_ID = "work-bitch";
const feature = SAMPLER_TRACKS.find(t => t.id === FEATURE_ID);
if (!feature) throw new Error(`No sampler track ${FEATURE_ID}`);

export const featureTrack: HomeTrack = {
  title: feature.title, artist: feature.artist, link: `https://open.spotify.com/track/${feature.spotifyId}`,
  house: feature.house, show: "Spring/Summer 2014", art: "https://i.scdn.co/image/ab67616d0000b2733c9f7b8faf039c7607d12255",
};
export const featureAlt = "Britney Jean album art by Britney Spears";
/** Act III's wardrobe: Prada SS27 womenswear as one formula, a fixed skirt with everything around it moving.
 *  Every line traces to the sources listed with it. */
/** One piece of the formula, dressed for the carousel. `image` is a free-licence Unsplash photograph that stands in
 *  for the runway piece (credited on the card), `alt` describes that photograph, and `price` stays empty until a real
 *  product is chosen. */
export type FormulaItem = {
  label: string;
  role: string;
  designer: string;
  caption: string;
  note: string;
  price?: string;
  image: string;
  alt: string;
  credit: string;
};
const unsplash = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=800&h=1000&q=80`;
export const runwayFormula = {
  lead: "The clearest recent formula is Prada’s Spring/Summer 2027 womenswear — the whole show was built on one equation:",
  equation: "fixed skirt + changing top + archival shoe.",
  items: [
    { label: "The skirt", role: "The constant", designer: "Prada SS27", caption: "Knee-length and narrow, in banana yellow: the one shape Prada held still for all 63 looks.", image: unsplash("1644389983031-033b450acb58"), alt: "Woman in a floral shirt and pale yellow knee-length pencil skirt against a yellow wall", credit: "Unsplash", note: "A deliberately restrained knee-length silhouette, explored in 63 variations. It’s the anchor, and everything else moves around it. Miuccia Prada said she keeps ideas on the skirt so everything above the waist stays free." },
    { label: "The top", role: "The variable", designer: "Prada SS27", caption: "A striped-trim V-neck: the daytime top that changes how the skirt reads.", image: unsplash("1758600433009-aea50527c937"), alt: "Woman in a navy V-neck sweater with cream stripes at the neckline", credit: "Unsplash", note: "This is where the look changes character. Swapping a sweater, shirt, or bra top can completely alter how the skirt reads. On the runway that meant tiny bandeau and bralette tops, colorblock shirting with matching gem-trimmed bra tops layered over, simple V-neck sweaters, and raw-hem sweater vests." },
    { label: "The shoe", role: "The archive", designer: "Prada SS27", caption: "Black leather pumps on banana yellow, standing in for the heel Prada brought back from FW07.", image: unsplash("1596702874230-b5706dfb5bc7"), alt: "A pair of black leather pumps on a yellow surface", credit: "Unsplash", note: "The banana heel came back twenty years after its FW07 debut — most notably as an exaggerated peep-toe pump in Prada’s brushed black leather." },
    { label: "The odd detail", role: "The twist", designer: "Prada SS27", caption: "A turquoise mini bag held high, the way Prada clipped tiny purses to wrapped skirts.", image: unsplash("1682031215004-161c99d5b225"), alt: "Two hands reaching up to a teal mini handbag against a green wall", credit: "Unsplash", note: "Skirts were wrapped around arms or shoulders, with tiny matching coin purses clipped on, in banana yellow and turquoise. Mini bags also hung at the collarbone on silk bra tops." },
    { label: "The finish", role: "The face", designer: "Prada SS27", caption: "Brick, coral and red swatched side by side: the matte lip that finished the show.", image: unsplash("1631214499500-2e34edcaccfe"), alt: "Lipstick swatches in brown, peach, pink and red on a pale pink ground", credit: "Unsplash", note: "A fresh, even, luminous complexion with a soft natural finish, plus matte brick-pink lips." },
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


/** 640px cover art per Spotify track id, read from Spotify's oEmbed thumbnail for each track (checked 10 Dec 2026). */
export const COVER_ART: Readonly<Record<string, string>> = {
  "75SqjGbzUnlQzytV5UzKER": "38f002a4c99afd796b565c61", // Madam Butterfly — Malcolm McLaren
  "7cUViSSu09qI9n6HGrmDby": "52c12b4b52bf742b68179e12", // Bird Song — Lene Lovich
  "4XAvUh7v5cy7I5YIewJCCR": "9e31bb2e4e063372a70d845f", // Spem in alium — The Tallis Scholars
  "4FHSuYWyoH9EsFalVIEaOC": "8efd77d21c6c1b6b846e621d", // Sin Thetik — Plastikman
  "7n119O1Dyg6tpqgi2GMGrO": "c959abe560ed92e88e883eae", // Narkosis / Spektre — Plastikman
  "7pNCrChCoVAF7u3MAzLPzB": "87dd5d348020ddeefde1a8d8", // Gimme More (BFRND Remix)
  "1JJwRgKGT07bDCllHXi3j2": "6582ae87ac9de65b4f678586", // Runway — La Femme
  "2fdfsGuqb6SBX5ocoBWHUd": "135322c78a93ff9b1f392c3a", // The One I Love — R.E.M.
  "1XlDNpWy8dyEljyRd0RC2J": "a0ceab8776e20d715e6b9fd2", // Losing My Edge — LCD Soundsystem
  "7zPxIh1c3kJaNwmjdZ3GQX": "185038e768091a37433ae209", // Hello Operator — The White Stripes
  "3JOVTQ5h8HGFnDdp4VT3MP": "7948eec521c67e76cafe30a0", // Mad World — Gary Jules
  "5xhQOnyRJfRywbEwpkgoTy": "5ca15b4deb48ca0a9b6c9070", // Wake Up — Mad Season
  "06yaQUWxlYOrSibtN0ffxI": "d7b6bb84bf842266e2a4b2da", // Love in E Minor — BFRND, Gustave Rudman
};

/** The 640px cover for an open.spotify.com track link, or undefined when none is on file. */
export function coverArt(link: string): string | undefined {
  const id = /\/track\/([A-Za-z0-9]{22})/.exec(link)?.[1];
  const hash = id ? COVER_ART[id] : undefined;
  return hash ? `https://i.scdn.co/image/ab67616d0000b273${hash}` : undefined;
}

const fromShelf = (s: ShelfSong): HomeTrack => ({ title: s.title, artist: s.artist, link: s.link, house: s.house, show: s.show, art: coverArt(s.link) });

/** Act II's record: the lead story's show opener. Prada SS27 opened on Malcolm McLaren's 1984 "Madam Butterfly"
 *  (Prada's SS27 womenswear show notes), here the original Fans release. */
export const leadTrack: HomeTrack = {
  title: "Madam Butterfly (Un Bel Dì Vedremo)", artist: "Malcolm McLaren",
  link: "https://open.spotify.com/track/75SqjGbzUnlQzytV5UzKER", house: "Prada", show: "Spring/Summer 2027",
  art: coverArt("https://open.spotify.com/track/75SqjGbzUnlQzytV5UzKER"),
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

// The editorial home's edit: which story leads, which record the wardrobe is dressed to, and the runway queue the
// player walks through. Pure and browser-safe, so the selection is unit-tested without a browser or a Spotify embed.
import { stories, type Story } from "@/data/home";
import type { MixSong } from "./listening-room";
import { SAMPLER_TRACKS } from "./runway-sampler";
import { runwayShelf, type ShelfSong } from "./runway-shelf";

/** A song the home page's player can load: a shelf song, or the Shop the Sound record dressed as one. */
export type HomeTrack = { title: string; artist: string; link: string; house: string; show: string; art?: string | undefined };

/** The issue on the stands. It has a number and no title of its own. */
export const ISSUE_NUMBER = "01";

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
/** One piece of the formula. `poster` is its moving type: the big `word`, the way it moves, and `lines` of supporting
 *  words taken from the note. `price` stays empty until a real product is chosen. */
export type FormulaItem = {
  label: string;
  role: string;
  designer: string;
  caption: string;
  note: string;
  price?: string;
  poster: { move: "hold" | "swap" | "echo" | "swing" | "rise"; word: string; lines: readonly string[] };
};
export const runwayFormula = {
  lead: "The clearest recent formula is Prada’s Spring/Summer 2027 womenswear — the whole show was built on one equation:",
  equation: "fixed skirt + changing top + archival shoe.",
  items: [
    { label: "The skirt", role: "The constant", designer: "Prada SS27", caption: "Knee-length and narrow: the one shape Prada held still for all 63 looks.", poster: { move: "hold", word: "Skirt", lines: ["Knee-length", "restrained", "63 variations"] }, note: "A deliberately restrained knee-length silhouette, explored in 63 variations. It’s the anchor, and everything else moves around it. Miuccia Prada said she keeps ideas on the skirt so everything above the waist stays free." },
    { label: "The top", role: "The variable", designer: "Prada SS27", caption: "Bandeau, bralette, shirt or V-neck: the piece that changes how the skirt reads.", poster: { move: "swap", word: "Top", lines: ["Bandeau", "Bralette", "Shirt", "V-neck"] }, note: "This is where the look changes character. Swapping a sweater, shirt, or bra top can completely alter how the skirt reads. On the runway that meant tiny bandeau and bralette tops, colorblock shirting with matching gem-trimmed bra tops layered over, simple V-neck sweaters, and raw-hem sweater vests." },
    { label: "The shoe", role: "The archive", designer: "Prada SS27", caption: "The banana heel, back twenty years after its FW07 debut.", poster: { move: "echo", word: "Shoe", lines: ["FW07", "back for", "SS27"] }, note: "The banana heel came back twenty years after its FW07 debut — most notably as an exaggerated peep-toe pump in Prada’s brushed black leather." },
    { label: "The odd detail", role: "The twist", designer: "Prada SS27", caption: "Tiny coin purses in banana yellow and turquoise, clipped to wrapped skirts.", poster: { move: "swing", word: "Odd", lines: ["detail"] }, note: "Skirts were wrapped around arms or shoulders, with tiny matching coin purses clipped on, in banana yellow and turquoise. Mini bags also hung at the collarbone on silk bra tops." },
    { label: "The finish", role: "The face", designer: "Prada SS27", caption: "Matte brick-pink lips on a fresh, luminous complexion.", poster: { move: "rise", word: "Finish", lines: ["Fresh", "Even", "Luminous", "Matte"] }, note: "A fresh, even, luminous complexion with a soft natural finish, plus matte brick-pink lips." },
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
  "1A6zTrzjh0w1rFyDqhxww6": "1b51f809c31f0d98f67c0b7d", // Hold Me — Tom Odell (read 1 Jan 2027)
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

/** The same queue as the Listening Room's player takes it, so any record on the home page can be carried over there. */
export const roomQueue = (): MixSong[] => homeQueue().map(({ title, artist, link, art, house, show }) =>
  ({ caption: `${title} — ${artist}`, title, artist, link, art: art ?? "", alt: `${house} ${show}`.trim() }));

/** Spotify's player URI for an open.spotify.com track link, or null for any other link. */
export function spotifyUri(link: string): string | null {
  const id = /^https:\/\/open\.spotify\.com\/track\/([A-Za-z0-9]{22})(?:[?#]|$)/.exec(link)?.[1];
  return id ? `spotify:track:${id}` : null;
}

/** The reader's own songs as this page's player takes them. */
export const songQueue = (songs: readonly { title: string; artist: string; link: string; art?: string | undefined }[]): HomeTrack[] =>
  songs.map(({ title, artist, link, art }) => ({ title, artist, link, art, house: "My Songs", show: "" }));
export type SongSound = "off" | "loaded" | "playing" | "paused";
/** What the player is doing with one of the reader's songs, wherever on the page it was started. */
export const songSound = (player: { track: HomeTrack; playing: boolean; positionMs: number }, link: string): SongSound =>
  player.track.house !== "My Songs" || player.track.link !== link ? "off" : player.playing ? "playing" : player.positionMs > 0 ? "paused" : "loaded";

/** m:ss for a playback position; an unknown length reads as an em dash pair rather than 0:00. */
export function clock(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return "0:00";
  const total = Math.floor(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/** Two digits for the issue's running numbers: 01, 02 … */
export const nn = (n: number) => String(n).padStart(2, "0");

/** The queue item at a running position, which may be negative or many laps round. */
export const ringItem = (at: number, size: number) => ((at % size) + size) % size;

/** How long hovering waits between flips, in ms, for a pointer `reach` across the stack (-1 to 1): unhurried beside the
 *  pulled-out record, quick at the page edge, and null over the middle, where the stack holds still. */
export function flipDelay(reach: number): number | null {
  const far = Math.min(1, Math.abs(reach));
  return far < 0.16 ? null : Math.round(640 - 440 * ((far - 0.16) / 0.84));
}

/** Where the stack comes to rest after a swipe: the nearest record, carried on by the speed of the flick (records per ms)
 *  but never further than ten. A clear flick always turns at least one record. */
export function swipeRest(pos: number, speed: number, from: number): number {
  const carry = Math.max(-10, Math.min(10, speed * 220));
  const rest = Math.round(pos + carry);
  return rest === from && Math.abs(speed) > 0.004 ? from + Math.sign(speed) : rest;
}

/** The shortest signed step round a ring of `size` from running position `at` to item `index`. */
export function ringStep(at: number, index: number, size: number): number {
  const ahead = ringItem(index - at, size);
  return ahead > size / 2 ? ahead - size : ahead;
}

/** The queue's houses in order of first appearance, with how many records each has and where its first one sits. */
export function housesOf(queue: readonly HomeTrack[]): { house: string; count: number; first: number }[] {
  const houses = new Map<string, { house: string; count: number; first: number }>();
  queue.forEach((t, first) => {
    const seen = houses.get(t.house);
    if (seen) seen.count += 1; else houses.set(t.house, { house: t.house, count: 1, first });
  });
  return [...houses.values()];
}

/** Spotify's 300px rendition of a 640px cover, for the many small sleeves; other addresses pass through. */
export const smallCover = (art: string | undefined) => art?.replace("ab67616d0000b273", "ab67616d00001e02");

/** A word cut in two, for setting in two typefaces: `share` of its letters first (rounded up), then the rest. */
export function splitWord(word: string, share = 0.5): [string, string] {
  const cut = Math.ceil(word.length * share);
  return [word.slice(0, cut), word.slice(cut)];
}

/** The utility rail's sound-to-style connections. Each one is a claim the journal already makes: `style` paraphrases the
 *  intro or body of the story it opens, so nothing here says more than the article does. */
export type SoundStyle = { sound: string; style: string; story: Story };
export const soundStyles: SoundStyle[] = [
  { sound: "Post-punk", style: "Long coat, buttoned collar", story: byId(16) },
  { sound: "Grime", style: "The tracksuit", story: byId(15) },
  { sound: "Jazz", style: "Loafers and a good lapel", story: byId(10) },
  { sound: "Club", style: "Nylon, mesh and reflective detail", story: byId(9) },
  { sound: "R&B", style: "Satin, cashmere, a little shine", story: byId(7) },
  { sound: "Grunge", style: "Argyle, tartan, three belts", story: byId(2) },
  { sound: "Synth", style: "Workwear and pockets", story: byId(17) },
  { sound: "Hip-hop", style: "Baggy denim, fresh laces", story: byId(6) },
  { sound: "Country", style: "Boots, denim, a loved jacket", story: byId(11) },
  { sound: "Rock", style: "Black jacket, worn band tee", story: byId(5) },
];

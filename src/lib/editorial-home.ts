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

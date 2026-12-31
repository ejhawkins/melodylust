// "Find a designer" in the Playlists tab: the room's runway songs by designer and season. Pure and browser-safe, so the
// matching is unit-tested without a browser.
import type { HomeTrack } from "./editorial-home";
import type { RunwaySong } from "./runway-songs";

/** A song that played at a show, as the search reads it. `link` is its Spotify track, which is how it's played. */
export type ShowSong = { link: string; title: string; artist: string; house: string; season: string; year: number; designers: string[] };
export type FoundShow = Omit<ShowSong, "link" | "title" | "artist"> & { key: string; songs: ShowSong[] };

/** The room's runway songs, then the home page's records it doesn't hold (the lead story's among them), each track once. A
 *  home page record's show is one line, "Fall/Winter 2025 · The Shed, New York"; one without a year isn't a show to look up. */
export function showSongs(runway: readonly RunwaySong[], home: readonly HomeTrack[]): ShowSong[] {
  const own = runway.map((s): ShowSong => ({ link: s.spotifyUrl, title: s.name, artist: s.artist, house: s.house, season: s.season, year: s.year, designers: s.designers.map(d => d.name) }));
  const held = new Set(own.map(s => s.link));
  return [...own, ...home.flatMap((t): ShowSong[] => {
    const [, season, year] = /^(\D+?) (\d{4})\b/.exec(t.show) ?? [];
    return season && year && !held.has(t.link) ? [{ link: t.link, title: t.title, artist: t.artist, house: t.house, season, year: Number(year), designers: [] }] : [];
  })];
}

/** What the reader asks for. Anything left empty means any. */
export type ShowAsk = { name: string; season: string; year: string };
export const ANY_SHOW: ShowAsk = { name: "", season: "", year: "" };

const SPRING = "Spring/Summer", AUTUMN = "Autumn/Winter";
/** Houses name the same half of the year differently: Balenciaga's "Summer" is Prada's "Spring/Summer". */
const half = (season: string) => /resort|cruise|pre-/i.test(season) ? season.trim() : /spring|summer/i.test(season) ? SPRING : /fall|autumn|winter/i.test(season) ? AUTUMN : season.trim();
const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const words = (text: string) => plain(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const unique = <T,>(items: T[]) => [...new Set(items)];

/** Everything a reader might type for a show: the house, who designed it, and the season in full or as "SS21". */
const termsFor = (s: ShowSong) => {
  const codes = ({ [SPRING]: ["ss"], [AUTUMN]: ["aw", "fw"] } as Record<string, string[]>)[half(s.season)] ?? [];
  return words([s.house, ...s.designers, s.season, half(s.season), s.year, ...codes.flatMap(c => [`${c}${String(s.year).slice(-2)}`, `${c}${s.year}`])].join(" "));
};

/** The kinds of season that have a song: the two main ones, then the rest A to Z. */
export const showSeasons = (songs: readonly ShowSong[]): string[] => {
  const held = unique(songs.map(s => half(s.season))), main = [SPRING, AUTUMN];
  return [...main.filter(m => held.includes(m)), ...held.filter(h => !main.includes(h)).sort()];
};
/** The years that have a song, newest first. */
export const showYears = (songs: readonly ShowSong[]): string[] => unique(songs.map(s => s.year)).sort((a, b) => b - a).map(String);
/** The houses and designers to suggest while typing, A to Z and each once. */
export const showNames = (songs: readonly ShowSong[]): string[] => unique(songs.flatMap(s => [s.house, ...s.designers])).sort((a, b) => a.localeCompare(b));

/** A show's season as the search writes it: "Autumn/Winter" for "Fall/Winter", else the house's own word. */
export const seasonLine = (s: { season: string; year: number }) => `${s.season.replace(/^Fall\//, "Autumn/")} ${s.year}`;
/** The search in a line: "Prada · Any season · 2027". */
export const askLine = (ask: ShowAsk) => [ask.name.trim() || "Any designer", ask.season || "Any season", ask.year || "Any year"].join(" · ");

/** The shows that match every word of the name (each as the start of a word), the season and the year, newest first and
 *  Autumn/Winter before Spring/Summer, the later of a year's two. */
export function findShows(songs: readonly ShowSong[], { name, season, year }: ShowAsk): FoundShow[] {
  const asked = words(name);
  const shows = new Map<string, FoundShow>();
  for (const song of songs) {
    if ((season && half(song.season) !== season) || (year && String(song.year) !== year)) continue;
    const terms = termsFor(song);
    if (!asked.every(word => terms.some(term => term.startsWith(word)))) continue;
    const key = `${song.house} ${song.season} ${song.year}`;
    const show = shows.get(key) ?? { key, house: song.house, season: song.season, year: song.year, designers: song.designers.filter(d => plain(d) !== plain(song.house)), songs: [] };
    show.songs.push(song);
    shows.set(key, show);
  }
  const late = (s: FoundShow) => Number(half(s.season) === AUTUMN);
  return [...shows.values()].sort((a, b) => b.year - a.year || late(b) - late(a) || a.house.localeCompare(b.house));
}

/** Every house with a show on file and how many, A to Z. */
export function showHouses(songs: readonly ShowSong[]): { house: string; shows: number }[] {
  const shows = findShows(songs, ANY_SHOW);
  return unique(shows.map(s => s.house)).sort((a, b) => a.localeCompare(b)).map(house => ({ house, shows: shows.filter(s => s.house === house).length }));
}

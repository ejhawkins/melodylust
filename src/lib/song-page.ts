// The shared song page (/song/$id): what it knows about a song, and the colours it takes from the cover. A song from the
// runway queue brings its show, and the lead story's record brings the story and the formula too; any other Spotify song
// gets the player and the places to hear it. Pure and browser-safe, so it's unit-tested without Spotify.
import { homeQueue, leadStory, leadTrack, runwayFormula, splitWord, type HomeTrack } from "./editorial-home";
import { SAMPLER_TRACKS } from "./runway-sampler";
import { spotifyTrackId } from "./album-art";
import { fold } from "./song-cover";
import { iconicSongs } from "@/data/home";

/** `apple` is where a cover found on Apple Music came from, and `of` the record it belongs to. */
export type SharedSong = { id: string; title: string; artist: string; art: string | null; url: string; apple?: string; of?: string };
export type RunwaySong = HomeTrack & { id: string };

const queue: RunwaySong[] = homeQueue().flatMap(t => { const id = spotifyTrackId(t.link); return id ? [{ ...t, id }] : []; });

/** The runway song with this Spotify id, or undefined for a song that isn't in the queue. */
export const runwaySong = (id: string) => queue.find(t => t.id === id);

/** A queued song as the page's loader returns it, so its page doesn't wait on Spotify. */
export function knownSong(id: string): SharedSong | null {
  const t = runwaySong(id);
  return t?.art ? { id, title: t.title, artist: t.artist, art: t.art, url: t.link } : null;
}

// Sentences the journal can stand behind; every other queued song gets the plain one below.
const LEADS: Readonly<Record<string, string>> = {
  "7cUViSSu09qI9n6HGrmDby": "Lene Lovich’s “Bird Song” is on the soundtrack Ben Brunnemer made for Thom Browne’s Fall/Winter 2025 show.",
  "1JJwRgKGT07bDCllHXi3j2": "La Femme’s “Runway” played at Celine for Spring/Summer 2019, Hedi Slimane’s debut for the house.",
};
const VERSIONS: Readonly<Record<string, string>> = {
  "4XAvUh7v5cy7I5YIewJCCR": "We don’t know which recording the show used. This one is by The Tallis Scholars.",
};

/** What the page says about the show: an opening sentence, the rest of the story when there is one, and how this
 *  recording differs from what was played. */
export function heardAt(song: RunwaySong): { lead: string; more: string[]; version?: string } {
  if (song.id === spotifyTrackId(leadTrack.link)) {
    const [first = "", ...rest] = leadStory.body.split("\n\n");
    const lead = /^.+?[.!?](?=\s|$)/.exec(first)?.[0] ?? first;
    return { lead, more: [first.slice(lead.length).trim(), ...rest].filter(Boolean) };
  }
  const version = VERSIONS[song.id] ?? SAMPLER_TRACKS.find(t => t.spotifyId === song.id)?.versionNote;
  return { lead: LEADS[song.id] ?? `“${song.title}” by ${song.artist} is part of this show’s soundtrack.`, more: [], ...(version ? { version } : {}) };
}

/** The formula belongs to the lead story's show, so only its record can wear it. */
export const wornWith = (id: string) => (id === spotifyTrackId(leadTrack.link) ? runwayFormula.items.map(i => ({ word: i.poster.word, caption: i.caption })) : []);

/** The next songs in the queue, each from another house. */
export function moreRunway(id: string, count = 2): RunwaySong[] {
  const at = queue.findIndex(t => t.id === id), seen = new Set(at < 0 ? [] : [queue[at]!.house]), out: RunwaySong[] = [];
  for (let i = 1; i <= queue.length && out.length < count; i++) {
    const t = queue[(at + i) % queue.length]!;
    if (t.id !== id && !seen.has(t.house)) { seen.add(t.house); out.push(t); }
  }
  return out;
}

/** Where else to hear it. Only Spotify's link is the song itself; the others search for it, and say so. */
export function elsewhere(song: Pick<SharedSong, "title" | "artist" | "url" | "apple">) {
  const q = encodeURIComponent(`${song.title} ${song.artist}`);
  return [
    { name: "Spotify", url: song.url, does: spotifyTrackId(song.url) ? "Opens the song" : "Searches for it" },
    { name: "Apple Music", url: song.apple ?? `https://music.apple.com/us/search?term=${q}`, does: !song.apple ? "Searches for it" : song.artist ? "Opens the song" : "Opens the artist" },
    { name: "YouTube", url: `https://www.youtube.com/results?search_query=${q}`, does: "Searches for it" },
    { name: "YouTube Music", url: `https://music.youtube.com/search?q=${q}`, does: "Searches for it" },
  ];
}

/** Songs the site already has on Spotify, by title and artist, so typing one in is enough to play it. */
const onFile = new Map([
  ...iconicSongs.flatMap(s => { const id = "link" in s && !/remix/i.test(s.alt) ? spotifyTrackId(s.link) : null, [title = "", artist = ""] = s.caption.split(" — "); return id ? [[`${fold(title)}|${fold(artist)}`, { id, title, artist }] as const] : []; }),
  ...queue.map(t => [`${fold(t.title)}|${fold(t.artist)}`, { id: t.id, title: t.title, artist: t.artist }] as const),
]);

/** A song from someone's Want List, as this page shows it. One that was only typed in has no Spotify track: its id is empty
 *  and its link searches Spotify instead. */
export function listedSong(item: { name: string; detail: string; link: string }): SharedSong {
  const id = spotifyTrackId(item.link) ?? "", known = id ? knownSong(id) : null;
  if (known) return known;
  const [title = item.name, ...by] = item.name.split(/\s+[—–]\s+/);
  const artist = by.join(", ") || (item.detail === "Artist rotation" ? "" : item.detail);
  const filed = id ? undefined : onFile.get(`${fold(title)}|${fold(artist)}`);
  if (filed) return knownSong(filed.id) ?? { ...filed, art: null, url: `https://open.spotify.com/track/${filed.id}` };
  return { id, title, artist, art: null, url: id ? `https://open.spotify.com/track/${id}` : `https://open.spotify.com/search/${encodeURIComponent(`${title} ${artist}`.trim())}` };
}
/** A title as up to three lines of type, for a sleeve with no cover: the shortest neighbours share a line. */
export function sleeveLines(title: string): string[] {
  const lines = title.replace(/\([^)]*\)/g, " ").trim().split(/\s+/).filter(Boolean);
  while (lines.length > 3) {
    let at = 0;
    for (let i = 1; i < lines.length - 1; i++) if (lines[i]!.length + lines[i + 1]!.length < lines[at]!.length + lines[at + 1]!.length) at = i;
    lines.splice(at, 2, `${lines[at]} ${lines[at + 1]}`);
  }
  return lines.length ? lines : [title];
}

/** The big word behind the cover: the house, or the artist when no show is on file (the first one of a long credit). */
export function posterName(artist: string, house?: string): string {
  return house ?? (artist.length <= 22 ? artist : artist.split(", ")[0]!);
}

/** A name set half in WTF Hammer and half in the XXX cut: two or more words part at the first space, one word in half. */
export function halves(name: string): { first: string; rest: string; apart: boolean } {
  const space = name.indexOf(" ");
  if (space > 0) return { first: name.slice(0, space), rest: name.slice(space + 1), apart: true };
  const [first, rest] = splitWord(name);
  return { first, rest, apart: false };
}
/** Roughly how wide `halves` runs, in ems, until the real type is measured. */
export function roughEms(name: string): number {
  const { first, rest, apart } = halves(name);
  return Math.max(0.5, first.length * 0.46 + rest.length * 0.27 + (apart ? 0.12 : 0));
}

export type SongInk = { ground: string; tint: string };
export const PLAIN_INK: SongInk = { ground: "#241722", tint: "#DCD2DA" };
/** Covers whose colours were picked by eye; the rest are read from the artwork. */
export const PICKED_INK: Readonly<Record<string, SongInk>> = {
  "75SqjGbzUnlQzytV5UzKER": { ground: "#471217", tint: "#F0C983" },
  "7cUViSSu09qI9n6HGrmDby": { ground: "#34351F", tint: "#E9CFA6" },
  "1JJwRgKGT07bDCllHXi3j2": { ground: "#2E2140", tint: "#CFC6DC" },
};

function hsl(r: number, g: number, b: number): [number, number, number] {
  const max = Math.max(r, g, b) / 255, min = Math.min(r, g, b) / 255, l = (max + min) / 2, d = max - min;
  if (!d) return [0, 0, l];
  const [x, y, z] = [r / 255, g / 255, b / 255];
  const h = max === x ? ((y - z) / d + 6) % 6 : max === y ? (z - x) / d + 2 : (x - y) / d + 4;
  return [h * 60, d / (1 - Math.abs(2 * l - 1)), l];
}
/** The hue (in 30° steps) that carries the most colour among the pixels `keep` allows, with its average saturation. */
function strongest(pixels: ArrayLike<number>, keep: (l: number) => boolean) {
  const bins = Array.from({ length: 12 }, () => ({ weight: 0, h: 0, s: 0 }));
  let kept = 0;
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    const [h, s, l] = hsl(pixels[i]!, pixels[i + 1]!, pixels[i + 2]!);
    if (!keep(l)) continue;
    kept++;
    const colour = s * (1 - Math.abs(2 * l - 1)), bin = bins[Math.floor(h / 30) % 12]!; // near-black and near-white hardly count
    bin.weight += colour; bin.h += h * colour; bin.s += s * colour;
  }
  const top = bins.reduce((a, b) => (b.weight > a.weight ? b : a));
  return kept && top.weight / kept > 0.02 ? { h: Math.round(top.h / top.weight), s: top.s / top.weight } : null;
}
/** Two colours from a cover's RGBA pixels: a deep ground that white type reads on, and a pale tint that reads on it. */
export function inkFrom(pixels: ArrayLike<number>): SongInk {
  const main = strongest(pixels, () => true);
  if (!main) return PLAIN_INK; // a black-and-white cover
  const pale = strongest(pixels, l => l > 0.5) ?? main;
  const pct = (s: number, low: number, high: number) => Math.round(Math.min(high, Math.max(low, s)) * 100);
  return { ground: `hsl(${main.h} ${pct(main.s, 0.2, 0.55)}% 16%)`, tint: `hsl(${pale.h} ${pct(pale.s, 0.2, 0.7)}% 78%)` };
}

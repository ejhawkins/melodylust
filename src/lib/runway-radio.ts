// Runway Radio on the Editorial Home: four eras taken from the Radio stations, each with the records that have a checked
// recording behind them. An era whose station names no checked recording has an empty playlist, and the page says so.
import { RADIO_STATIONS, type RadioStation } from "./radio-stations";
import type { HomeTrack } from "./editorial-home";

export type Era = {
  name: string;
  /** "London ’77", as the station has it. */
  place: string;
  /** "Punk ’77" */
  label: string;
  /** Loaded into the shared player as they are, so the player can tell which era it holds by identity. */
  tracks: readonly HomeTrack[];
};

/** One stand-in record for each station that names none of its own yet, checked on Spotify the same way (25 Dec 2026).
 *  They play on the home page and in the Listening Room's Playlists tab; once a station has a checked record of its own, its stand-in is ignored. */
const SAMPLES: Record<string, NonNullable<RadioStation["tracks"]>> = {
  Mod: [{ title: "You Really Got Me", artist: "The Kinks", year: 1964, spotifyId: "6tZdL3Zp8JgrfDbsSeSV1S" }],
  Punk: [{ title: "Neat Neat Neat", artist: "The Damned", year: 1977, spotifyId: "5GXPPOmtympg9ul3hNQqW4" }],
  Grunge: [{ title: "Smells Like Teen Spirit", artist: "Nirvana", year: 1991, spotifyId: "5ghIJDpPoe3CfHMGu71E6T" }],
};

export function eraOf(station: RadioStation): Era {
  const label = `${station.name} ${/’\d\d$/.exec(station.place)?.[0] ?? ""}`.trim();
  const own = station.tracks?.some(t => t.spotifyId) ? station.tracks : SAMPLES[station.name];
  const tracks = (own ?? []).flatMap(t => t.spotifyId
    ? [{ title: t.title, artist: t.artist, link: `https://open.spotify.com/track/${t.spotifyId}`, house: label, show: `${station.name}, ${t.year}` }]
    : []);
  return { name: station.name, place: station.place, label, tracks };
}

/** The stations on the home page's tuner, in the order they happened. */
const ON_THE_BAND = ["Mod", "Punk", "Post-Punk", "Grunge"];
export const ERAS: readonly Era[] = ON_THE_BAND.map(name => {
  const station = RADIO_STATIONS.find(s => s.name === name);
  if (!station) throw new Error(`No Radio station called ${name}`);
  return eraOf(station);
});

/** Where the tuner opens: the era with the most to play, the earlier of two equals. */
export const openingEra = (eras: readonly Era[] = ERAS) => eras.reduce((best, e, i) => e.tracks.length > eras[best]!.tracks.length ? i : best, 0);

/** The line under the title. The first era has nothing before it to count from. */
export const eraLine = (at: number, eras: readonly Era[] = ERAS) => at === 0 ? `It starts with ${eras[0]!.name}.` : `From ${eras[0]!.name} to ${eras[at]!.name}.`;

/** The tuner's band, in years. */
export const BAND = { from: 60, to: 95 } as const;

/** Where an era sits on the band, 0 to 1, by its own year. An era with no year rests at the start. */
export function eraTune(era: Pick<Era, "label">): number {
  const year = Number(/’(\d\d)$/.exec(era.label)?.[1] ?? BAND.from);
  return Math.min(1, Math.max(0, (year - BAND.from) / (BAND.to - BAND.from)));
}

/** Where era `at` sits on the dial, in degrees clockwise from the top. They climb the left side and come down the right,
 *  so the needle never rests across the name above it or the count below. */
export function eraTurn(at: number, count = ERAS.length): number {
  const left = Math.ceil(count / 2);
  const [k, of, from] = at < left ? [at, left, 258] : [at - left, count - left, 78];
  return from + (of > 1 ? (24 * k) / (of - 1) : 12);
}

/** The needle's next resting turn: the short way round from wherever it has got to. */
export function turnTo(from: number, target: number): number {
  const ahead = (((target - from) % 360) + 360) % 360;
  return from + (ahead > 180 ? ahead - 360 : ahead);
}

/** What the era is doing, in words. Never "Live": these are recordings. */
export type EraState = "none" | "ready" | "playing" | "paused";
export const ERA_STATUS: Record<EraState, string> = { none: "No audio yet", ready: "Ready to play", playing: "Playing", paused: "Paused" };

const COUNT = ["No", "One", "Two", "Three", "Four", "Five", "Six"];
/** The small print under the controls: what will play, what is playing, or why nothing can. */
export function eraNote(era: Era, state: EraState, track?: HomeTrack): string {
  const { tracks } = era;
  if (state === "none") return `We haven’t verified any recordings for ${era.label} yet, so there’s nothing to play here.`;
  if (state !== "ready" && track) return `“${track.title}” by ${track.artist}, record ${tracks.indexOf(track) + 1} of ${tracks.length}.`;
  const names = [...new Set(tracks.map(t => t.artist))];
  const by = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0];
  return `${COUNT[tracks.length] ?? tracks.length} ${tracks.length === 1 ? "record" : "records"}: ${by}. Playback starts on request.`;
}

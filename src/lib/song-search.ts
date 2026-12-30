// Finding a song by name in Apple's public music search: its reply, turned into songs the Studio can keep. Apple has no
// Spotify track to play, so a song found here can be saved and opened at Apple Music, and says it has no preview.
import type { AppleResult } from "./song-cover";
import { sameSong, type NewTrack } from "./studio";

export type SongSearch = { status: "ok"; songs: NewTrack[] } | { status: "unavailable" };
type SongResult = AppleResult & { trackTimeMillis?: number };

const https = (url: string | undefined) => (url?.startsWith("https://") ? url : undefined);
const length = (ms: number) => `${Math.floor(ms / 60_000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;

export const songQuery = (query: string) => new URLSearchParams({ term: query, media: "music", entity: "song", country: "US", limit: "25" });

/** The songs in Apple's reply, each once (an album cut and its single are one song), at most `count`. */
export function songsFrom(results: readonly SongResult[], count = 8): NewTrack[] {
  const songs: NewTrack[] = [];
  for (const r of results) {
    const apple = https(r.trackViewUrl), art = https(r.artworkUrl100)?.replace(/\/\d+x\d+bb\./, "/600x600bb.");
    if (!r.trackName || !r.artistName || !apple) continue;
    const song: NewTrack = { title: r.trackName, artist: r.artistName, apple, ...(r.collectionName ? { album: r.collectionName } : {}), ...(art ? { art } : {}), ...(r.trackTimeMillis ? { duration: length(r.trackTimeMillis) } : {}) };
    if (!songs.some(s => sameSong(s, song))) songs.push(song);
    if (songs.length === count) break;
  }
  return songs;
}

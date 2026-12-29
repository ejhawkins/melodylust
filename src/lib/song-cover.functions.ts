import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { artistIdIn, coverQuery, meantArtist, pickCover, type AppleResult, type SongCover, type TypedSong } from "./song-cover";

// Apple's public search needs no key but answers only about twenty questions a minute, so each answer is kept for a day.
export const MAX_COVERS = 20;
const DAY_MS = 24 * 60 * 60 * 1000, AT_ONCE = 5, KEEP = 2_000;
const known = new Map<string, { at: number; cover: SongCover | null }>();

async function ask(path: string): Promise<AppleResult[]> {
  const response = await fetch(`https://itunes.apple.com/${path}`, { signal: AbortSignal.timeout(6000) });
  if (!response.ok) throw new Error(`Apple returned ${response.status}`); // asked too often: try again another time
  return (await response.json() as { results?: AppleResult[] }).results ?? [];
}

/** A short title can be missing from the search, so look through the artist's own songs. */
async function inCatalog(results: readonly AppleResult[], song: TypedSong) {
  const id = song.artist ? artistIdIn(results, song.artist) : null;
  return id ? pickCover(await ask(`lookup?id=${id}&entity=song&limit=200&country=US`), song) : null;
}

async function coverOf(song: TypedSong): Promise<SongCover | null> {
  const key = `${song.title}|${song.artist}`.toLowerCase(), saved = known.get(key);
  if (saved && Date.now() - saved.at < DAY_MS) return saved.cover;
  try {
    const results = await ask(`search?${coverQuery(song)}`);
    let cover = pickCover(results, song) ?? await inCatalog(results, song);
    if (!cover) { // perhaps the artist's name was typed with a slip
      const named = song.artist ? await ask(`search?${coverQuery({ title: song.artist, artist: "" })}`) : results;
      const meant = meantArtist(named, song.artist || song.title);
      const fixed = meant && (song.artist ? { ...song, artist: meant } : { title: meant, artist: "" });
      const found = fixed && (pickCover([...results, ...named], fixed) ?? await inCatalog(named, fixed));
      if (found) cover = { ...found, meant };
    }
    if (known.size >= KEEP) known.clear();
    known.set(key, { at: Date.now(), cover });
    return cover;
  } catch { return null; }
}

/** The covers for typed songs, in the order asked; null where Apple has no sure match. Never throws. */
export const getSongCovers = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ songs: z.array(z.object({ title: z.string().trim().min(1).max(160), artist: z.string().trim().max(260) })).max(MAX_COVERS) }).parse(input))
  .handler(async ({ data }): Promise<(SongCover | null)[]> => {
    const covers: (SongCover | null)[] = [];
    for (let i = 0; i < data.songs.length; i += AT_ONCE) covers.push(...await Promise.all(data.songs.slice(i, i + AT_ONCE).map(coverOf)));
    return covers;
  });

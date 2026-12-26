import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { coverQuery, pickCover, type AppleResult, type SongCover, type TypedSong } from "./song-cover";

// Apple's public search needs no key but answers only about twenty questions a minute, so each answer is kept for a day.
export const MAX_COVERS = 20;
const DAY_MS = 24 * 60 * 60 * 1000, AT_ONCE = 5, KEEP = 2_000;
const known = new Map<string, { at: number; cover: SongCover | null }>();

async function coverOf(song: TypedSong): Promise<SongCover | null> {
  const key = `${song.title}|${song.artist}`.toLowerCase(), saved = known.get(key);
  if (saved && Date.now() - saved.at < DAY_MS) return saved.cover;
  try {
    const response = await fetch(`https://itunes.apple.com/search?${coverQuery(song)}`, { signal: AbortSignal.timeout(6000) });
    if (!response.ok) return null; // asked too often: try again another time
    const { results } = await response.json() as { results?: AppleResult[] };
    const cover = pickCover(results ?? [], song);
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

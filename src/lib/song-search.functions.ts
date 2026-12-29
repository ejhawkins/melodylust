import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { songQuery, songsFrom, type SongSearch } from "./song-search";
import type { NewTrack } from "./studio";

// Apple's public search needs no key but answers only about twenty questions a minute, so each answer is kept for a day.
const DAY_MS = 24 * 60 * 60 * 1000, KEEP = 500;
const known = new Map<string, { at: number; songs: NewTrack[] }>();

/** Songs by title or artist from Apple's public catalogue. Says "unavailable" rather than "no results" when Apple can't answer. */
export const searchSongs = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ query: z.string().trim().min(1).max(120) }).parse(input))
  .handler(async ({ data }): Promise<SongSearch> => {
    const key = data.query.toLowerCase(), saved = known.get(key);
    if (saved && Date.now() - saved.at < DAY_MS) return { status: "ok", songs: saved.songs };
    try {
      const response = await fetch(`https://itunes.apple.com/search?${songQuery(data.query)}`, { signal: AbortSignal.timeout(6000) });
      if (!response.ok) return { status: "unavailable" };
      const songs = songsFrom((await response.json() as { results?: Parameters<typeof songsFrom>[0] }).results ?? []);
      if (known.size >= KEEP) known.clear();
      known.set(key, { at: Date.now(), songs });
      return { status: "ok", songs };
    } catch { return { status: "unavailable" }; }
  });

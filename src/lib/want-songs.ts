// One list of songs on the Editorial Home: what the reader saved with Add a song and what they put on the Want List any other
// way. Both stay in their own device storage; this reads them as one, so a song is never listed twice and never left behind.
import { useMemo } from "react";
import { NO_ARTIST, noteSaved, parseMusicLink, readStudio, removeSaved, sameSong, saveSong, useStudio, type NewTrack, type StudioState, type StudioTrack } from "./studio";
import { readWishes, takeWish, updateWish, useWishlist, type WishItem } from "./wishlist";

/** A Want List item. `saved` is the id of the saved song it shows (or doubles); `song` is what can be played, when known. */
export type WantItem = WishItem & { saved?: string; song?: NewTrack };

/** What a song on the Want List is called and by whom. Some are kept as "Title — Artist"; an artist on their own is no song. */
export function songOf(wish: WishItem): NewTrack | null {
  if (wish.kind !== "song" || wish.detail === "Artist rotation") return null;
  const [title, artist] = wish.detail ? [wish.name, wish.detail] : wish.name.split(" — ");
  const at = parseMusicLink(wish.link);
  return { title: title!.trim(), artist: artist?.trim() || NO_ARTIST, ...(at?.source === "spotify" && at.kind === "track" ? { spotify: at.id } : {}) };
}
const linkOf = (t: StudioTrack) => t.spotify ? `https://open.spotify.com/track/${t.spotify}` : t.apple ?? `https://open.spotify.com/search/${encodeURIComponent(`${t.title} ${t.artist}`)}`;
const madeAt = (wish: WishItem) => Number(wish.id.split("-")[0]) || 0;

/** The Want List with every saved song in it, oldest first. */
export function wantItems(wishes: readonly WishItem[], studio: Pick<StudioState, "tracks" | "saved">): WantItem[] {
  const byId = new Map(studio.tracks.map(t => [t.id, t]));
  const saved = studio.saved.flatMap(s => { const track = byId.get(s.id); return track ? [{ ...s, track }] : []; });
  const listed = new Set<string>();
  const out: WantItem[] = wishes.map(wish => {
    const song = songOf(wish), copy = song && (saved.find(s => s.id === wish.savedAs) ?? saved.find(s => sameSong(s.track, song)));
    if (copy) listed.add(copy.id);
    return { ...wish, ...(copy ? { saved: copy.id, song: copy.track } : song ? { song } : {}) };
  });
  for (const { id, at, note, track } of saved) {
    if (listed.has(id)) continue;
    const item: WantItem = { id: `${at}-saved-${id}`, kind: "song", name: track.title, detail: track.artist === NO_ARTIST ? "" : track.artist, link: linkOf(track), note: note ?? "", saved: id, song: track };
    const next = out.findIndex(other => madeAt(other) > at);
    out.splice(next < 0 ? out.length : next, 0, item);
  }
  return out;
}

export function useWantList(): WantItem[] {
  const wishes = useWishlist(), { tracks, saved } = useStudio();
  return useMemo(() => wantItems(wishes, { tracks, saved }), [wishes, tracks, saved]);
}

/** Saves every song that is on the Want List but not yet in My Songs, once each. The Want List keeps its own copy. */
export function fileListedSongs(tried: Set<string>) {
  for (const wish of readWishes()) {
    const song = songOf(wish);
    if (!song || wish.savedAs || tried.has(wish.id)) continue;
    tried.add(wish.id);
    const kept = saveSong(song);
    if (kept.status === "failed") continue;
    if (wish.note) noteSaved(kept.id, wish.note);
    updateWish(wish.id, { savedAs: kept.id });
  }
}

/** Takes a song out of My Songs and off the Want List together, so neither brings the other back. */
export function removeSong(id: string, alsoPlaylists = false): (() => boolean) | null {
  const listed = wantItems(readWishes(), readStudio()).filter(item => item.saved === id);
  const back = removeSaved(id, alsoPlaylists);
  if (!back) return null;
  const undo = [...listed.map(item => takeWish(item.id)).filter(x => x !== null).reverse(), back];
  return () => undo.map(put => put()).every(Boolean);
}

/** Takes an item off everywhere it is kept. Playlists keep the song. Returns how to put it back, or null if nothing changed. */
export function takeOffList(item: WantItem): (() => boolean) | null {
  return item.saved ? removeSong(item.saved) : takeWish(item.id);
}
export function noteOnList(item: WantItem, note: string) {
  if (item.saved && item.id.endsWith(`-saved-${item.saved}`)) noteSaved(item.saved, note); else updateWish(item.id, { note });
}

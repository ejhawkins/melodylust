import { useEffect, useState } from "react";
import type { MixSong } from "./listening-room";
import { fold } from "./song-cover";

/** A song in the Studio: title, artist and (when known) a Spotify track id used for the embed preview. `apple` is the song's
 *  page at Apple Music, where its details and cover came from. `pasted` marks details read from a Spotify link. */
export type StudioTrack = { id: string; title: string; artist: string; album?: string; duration?: string; genre?: string; art?: string; spotify?: string; apple?: string; pasted?: boolean };
export type NewTrack = Omit<StudioTrack, "id">;
export type StudioPlaylist = { id: string; name: string; trackIds: string[]; at: number };
/** `saved` is what the reader chose to keep, newest last. `tracks` is only the lookup the ids point into (the catalogue and
 *  anything brought in), so a song being in it never means the reader saved it. */
export type SavedSong = { id: string; at: number; note?: string };
export type StudioState = { tracks: StudioTrack[]; playlists: StudioPlaylist[]; saved: SavedSong[] };

const KEY = "ml-studio";
const EVT = "ml-studio-change";

/** The catalogue every Studio starts with. Spotify ids are public track ids used only for the embed. Covers are each
 *  record's own album art, from Spotify; After the Storm and Doja carry ids Spotify doesn't recognise, so theirs come from
 *  Deezer. */
export const CATALOG: StudioTrack[] = [
  { id: "c1", title: "Blinding Lights", artist: "The Weeknd", album: "After Hours", duration: "3:20", genre: "Synth-pop", spotify: "0VjIjW4GlUZAMYd2vXMi3b", art: "https://image-cdn-fa.spotifycdn.com/image/ab67616d00001e028863bc11d2aa12b54f5aeb36" },
  { id: "c2", title: "Levitating", artist: "Dua Lipa", album: "Future Nostalgia", duration: "3:23", genre: "Pop", spotify: "463CkQjx2Zk1yXoBuierM9", art: "https://image-cdn-ak.spotifycdn.com/image/ab67616d00001e02e073fc43880772d66ca4c0ff" },
  { id: "c3", title: "After the Storm", artist: "Kali Uchis", album: "Isolation", duration: "3:27", genre: "R&B", spotify: "3UZ9j4cmmgVdYjK0tdPyRz", art: "https://cdn-images.dzcdn.net/images/cover/61b09123f6a89985c5c18f1feb41a2b3/500x500-000000-80-0-0.jpg" },
  { id: "c4", title: "Pink + White", artist: "Frank Ocean", album: "Blonde", duration: "3:04", genre: "R&B", spotify: "3xKsf9qdS1CyvXSMEid6g8", art: "https://image-cdn-fa.spotifycdn.com/image/ab67616d00001e02c5649add07ed3720be9d5526" },
  { id: "c5", title: "Get Lucky", artist: "Daft Punk", album: "Random Access Memories", duration: "6:09", genre: "Disco", spotify: "69kOkLUCkxIZYexIgSG8rq", art: "https://image-cdn-fa.spotifycdn.com/image/ab67616d00001e029b9b36b0e22870b9f542d937" },
  { id: "c6", title: "Kill Bill", artist: "SZA", album: "SOS", duration: "2:33", genre: "R&B", spotify: "1Qrg8KqiBpW07V7PNxwwwL", art: "https://image-cdn-fa.spotifycdn.com/image/ab67616d00001e02c5276ed6cb0287df8d9be07f" },
  { id: "c7", title: "Espresso", artist: "Sabrina Carpenter", album: "Short n' Sweet", duration: "2:55", genre: "Pop", spotify: "2qSkIjg1o9h3YT9RAgYN75", art: "https://image-cdn-fa.spotifycdn.com/image/ab67616d00001e02659cd4673230913b3918e0d5" },
  { id: "c8", title: "Doja", artist: "Central Cee", album: "No More Leaks", duration: "1:37", genre: "Rap", spotify: "2LcXJP95e4HKS8W7RBzOB6", art: "https://cdn-images.dzcdn.net/images/cover/1360ff342ec9c0a7b8f66d5d02b3d1ec/500x500-000000-80-0-0.jpg" },
  { id: "c9", title: "Redbone", artist: "Childish Gambino", album: "Awaken, My Love!", duration: "5:26", genre: "Funk", spotify: "0wXuerDYiBnERgIpbb3JBR", art: "https://image-cdn-ak.spotifycdn.com/image/ab67616d00001e02f78c98bbf2b3c9e2a764203e" },
  { id: "c10", title: "Ivy", artist: "Frank Ocean", album: "Blonde", duration: "4:09", genre: "R&B", spotify: "2ZWlPOoWh0626oTaHrnl2a", art: "https://image-cdn-ak.spotifycdn.com/image/ab67616d00001e02c5649add07ed3720be9d5526" },
  { id: "c11", title: "Physical", artist: "Dua Lipa", album: "Future Nostalgia", duration: "3:13", genre: "Pop", spotify: "3AzjcOeAmA57TIOr9zF1ZW", art: "https://image-cdn-fa.spotifycdn.com/image/ab67616d00001e02c88bae7846e62a8ba59ee0bd" },
  { id: "c12", title: "Feel Good Inc.", artist: "Gorillaz", album: "Demon Days", duration: "3:41", genre: "Alt", spotify: "0d28khcov6AiegSCpG5TuT", art: "https://image-cdn-fa.spotifycdn.com/image/ab67616d00001e02622aefd794f6fe4d8e714358" },
];

/** The playlists the Studio used to start everyone with. They are no longer handed out, but a reader who already has them
 *  keeps them; knowing them tells the songs a reader added from the ones that came with the page. */
const STARTERS: Readonly<Record<string, readonly string[]>> = { liked: ["c1", "c4", "c7"], late: ["c3", "c6", "c10", "c9"], work: ["c2", "c5", "c8", "c11"] };
const empty = (): StudioState => ({ tracks: CATALOG, playlists: [], saved: [] });

/** A Studio from before songs could be saved on their own: everything the reader put there themselves (songs they brought in,
 *  and songs they added to a playlist) becomes a saved song. The songs the starter playlists came with don't. */
export function savedFrom({ tracks, playlists }: Pick<StudioState, "tracks" | "playlists">): SavedSong[] {
  const known = new Set(tracks.map(t => t.id)), ours = new Set(CATALOG.map(t => t.id)), saved = new Map<string, SavedSong>();
  const keep = (id: string, at: number) => { if (known.has(id) && !saved.has(id)) saved.set(id, { id, at }); };
  for (const p of [...playlists].sort((x, y) => x.at - y.at)) for (const id of p.trackIds) if (!STARTERS[p.id]?.includes(id)) keep(id, p.at);
  for (const t of tracks) if (!ours.has(t.id)) keep(t.id, 0);
  return [...saved.values()];
}

const catalogArt = new Map(CATALOG.map(track => [track.id, track.art]));
/** A saved track with its album art: the catalogue's own cover for catalogue songs (saved Studios kept the old stock
 *  photos), and no stock photo for any other, so the page asks Spotify for the record's cover instead. */
function withAlbumArt(track: StudioTrack): StudioTrack {
  const art = catalogArt.get(track.id) ?? (track.art && !track.art.includes("images.unsplash.com") ? track.art : undefined);
  const { art: _old, ...rest } = track;
  return art ? { ...rest, art } : rest;
}

export function readStudio(): StudioState {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return empty();
    const s = JSON.parse(raw) as Partial<StudioState>;
    if (!Array.isArray(s.tracks) || !Array.isArray(s.playlists)) return empty();
    const tracks = s.tracks.map(withAlbumArt), playlists = s.playlists;
    return { ...s, tracks, playlists, saved: Array.isArray(s.saved) ? s.saved : savedFrom({ tracks, playlists }) };
  } catch { return empty(); }
}
/** False when this browser wouldn't keep it (private mode, storage full or blocked), so no one is told it was saved. */
function write(s: StudioState): boolean {
  try { window.localStorage.setItem(KEY, JSON.stringify(s)); } catch { return false; }
  window.dispatchEvent(new Event(EVT));
  return true;
}
/** Whether this browser keeps anything at all. */
export function canKeep(): boolean {
  try { window.localStorage.setItem(`${KEY}-check`, "1"); window.localStorage.removeItem(`${KEY}-check`); return true; } catch { return false; }
}
const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** The name a song without one gets; never used to match two songs. */
export const NO_ARTIST = "Unknown artist";
const lead = (artist: string) => fold(artist.split(/\s*[,&]\s*|\s+(?:feat\.?|ft\.?|featuring)\s+/i)[0] ?? artist);
/** The same song: the same Spotify track or Apple page, or else the same whole title ("Ivy" is not "Ivy (Live)") by the same
 *  lead artist. */
export function sameSong(a: NewTrack, b: NewTrack): boolean {
  if (a.spotify && a.spotify === b.spotify) return true;
  if (a.apple && a.apple === b.apple) return true;
  const title = fold(a.title), by = lead(a.artist);
  return Boolean(title && by) && title === fold(b.title) && by === lead(b.artist) && a.artist !== NO_ARTIST;
}
/** What a second copy of a song knows that the first doesn't, such as the Spotify track that lets it play. */
const fuller = (track: StudioTrack, more: NewTrack): StudioTrack => ({ ...more, ...track });

/** The saved copy of a song, if there is one. */
export const savedCopy = (s: StudioState, song: NewTrack) => {
  const ids = new Set(s.saved.map(x => x.id));
  return s.tracks.find(t => ids.has(t.id) && sameSong(t, song));
};

export type SaveResult = { status: "saved" | "already"; id: string } | { status: "failed" };
/** Keeps a song. It never touches a playlist, never plays anything, and says "saved" only once it is stored. */
export function saveSong(song: NewTrack): SaveResult {
  const s = readStudio(), had = savedCopy(s, song), known = had ?? s.tracks.find(t => sameSong(t, song));
  const { id: _id, ...fresh } = song as StudioTrack;
  const track = known ? fuller(known, fresh) : { ...fresh, id: uid() };
  const tracks = known ? s.tracks.map(t => (t.id === known.id ? track : t)) : [...s.tracks, track];
  if (had) { if (JSON.stringify(track) !== JSON.stringify(had)) write({ ...s, tracks }); return { status: "already", id: had.id }; }
  return write({ ...s, tracks, saved: [...s.saved, { id: track.id, at: Date.now() }] }) ? { status: "saved", id: track.id } : { status: "failed" };
}

const insert = <T,>(list: readonly T[], at: number, item: T): T[] => [...list.slice(0, at), item, ...list.slice(at)];

/** The playlists a song is in. */
export const playlistsWith = (s: StudioState, id: string) => s.playlists.filter(p => p.trackIds.includes(id));

/** Takes a song out of Saved songs. Its playlists keep it unless `alsoPlaylists` says otherwise. Returns how to put everything
 *  back, or null when it couldn't be stored. */
export function removeSaved(id: string, alsoPlaylists = false): (() => boolean) | null {
  const s = readStudio(), at = s.saved.findIndex(x => x.id === id), was = s.saved[at];
  if (!was) return null;
  const places = alsoPlaylists ? playlistsWith(s, id).map(p => ({ id: p.id, at: p.trackIds.indexOf(id) })) : [];
  const drop = new Set(places.map(p => p.id));
  const done = write({ ...s, saved: s.saved.filter(x => x.id !== id), playlists: s.playlists.map(p => (drop.has(p.id) ? { ...p, trackIds: p.trackIds.filter(t => t !== id) } : p)) });
  return done ? () => {
    const now = readStudio();
    return write({ ...now, saved: now.saved.some(x => x.id === id) ? now.saved : insert(now.saved, at, was),
      playlists: now.playlists.map(p => { const place = places.find(x => x.id === p.id); return place && !p.trackIds.includes(id) ? { ...p, trackIds: insert(p.trackIds, place.at, id) } : p; }) });
  } : null;
}

/** Keeps the reader's own note with a saved song. */
export function noteSaved(id: string, note: string): boolean {
  const s = readStudio();
  return write({ ...s, saved: s.saved.map(x => (x.id === id ? { ...x, note } : x)) });
}

/** Adds what was looked up later (a cover and where it came from) to songs that had none. */
export function addCovers(found: ReadonlyMap<string, { art: string; link: string }>) {
  if (!found.size) return;
  const s = readStudio();
  write({ ...s, tracks: s.tracks.map(t => { const c = found.get(t.id); return c && !t.art ? { ...t, art: c.art, apple: t.apple ?? c.link } : t; }) });
}

/** Makes an empty playlist, or returns null when it couldn't be stored. */
export function createStudioPlaylist(name: string): StudioPlaylist | null {
  const s = readStudio();
  const p: StudioPlaylist = { id: uid(), name: name.trim().slice(0, 60) || `Playlist ${s.playlists.length + 1}`, trackIds: [], at: Date.now() };
  return write({ ...s, playlists: [...s.playlists, p] }) ? p : null;
}
/** The reader's own copy of a playlist, to add to or trim: its songs in order, saved to My Songs with it. A name already
 *  taken is numbered. Returns null, with nothing left behind, when it couldn't be stored. */
export function copyPlaylist(title: string, songs: readonly { title: string; artist: string; art: string; link: string }[]): StudioPlaylist | null {
  const taken = new Set(readStudio().playlists.map(p => p.name)), base = `${title}, my copy`.slice(0, 56);
  let name = base;
  for (let n = 2; taken.has(name); n++) name = `${base} ${n}`;
  const made = createStudioPlaylist(name);
  if (!made) return null;
  const done = importTracks(made.id, songs.map(({ title, artist, art, link }) => {
    const id = parseMusicLink(link)?.id;
    return { title, artist, ...(art ? { art } : {}), ...(id ? { spotify: id } : {}) };
  }));
  if (!done) { deleteStudioPlaylist(made.id); return null; }
  return made;
}
/** Deletes a playlist; its saved songs stay saved. Returns how to bring it back. */
export function deleteStudioPlaylist(id: string): (() => boolean) | null {
  const s = readStudio(), at = s.playlists.findIndex(p => p.id === id), was = s.playlists[at];
  if (!was || !write({ ...s, playlists: s.playlists.filter(p => p.id !== id) })) return null;
  return () => { const now = readStudio(); return now.playlists.some(p => p.id === id) || write({ ...now, playlists: insert(now.playlists, at, was) }); };
}
/** Puts a song in several playlists at once (last, or at a place), or takes it out. */
export function setInPlaylists(playlistIds: readonly string[], trackId: string, on: boolean, at = Infinity): boolean {
  const s = readStudio();
  return write({ ...s, playlists: s.playlists.map(p => !playlistIds.includes(p.id) ? p : { ...p, trackIds: on ? (p.trackIds.includes(trackId) ? p.trackIds : insert(p.trackIds, at, trackId)) : p.trackIds.filter(t => t !== trackId) }) });
}
export const setInPlaylist = (playlistId: string, trackId: string, on: boolean, at?: number) => setInPlaylists([playlistId], trackId, on, at);

/** Saves a list of songs the reader brought in, and puts them in a playlist when one is named. Songs already here are reused.
 *  Returns how many were new to Saved songs and how many were there already, or null when it couldn't be stored. */
export function importTracks(playlistId: string | null, incoming: readonly NewTrack[]): { added: number; already: number } | null {
  const s = readStudio();
  const tracks = [...s.tracks], ids: string[] = [];
  for (const t of incoming) {
    const at = tracks.findIndex(x => sameSong(x, t));
    if (at >= 0) { tracks[at] = fuller(tracks[at]!, t); ids.push(tracks[at]!.id); }
    else { const n = { ...t, id: uid() }; tracks.push(n); ids.push(n.id); }
  }
  const unique = [...new Set(ids)], had = new Set(s.saved.map(x => x.id)), added = unique.filter(i => !had.has(i)), at = Date.now();
  const done = write({ ...s, tracks, saved: [...s.saved, ...added.map(id => ({ id, at }))], playlists: s.playlists.map(p => p.id !== playlistId ? p : { ...p, trackIds: [...p.trackIds, ...unique.filter(i => !p.trackIds.includes(i))] }) });
  return done ? { added: added.length, already: unique.length - added.length } : null;
}

export function useStudio(): StudioState {
  const [s, setS] = useState<StudioState>(empty);
  useEffect(() => {
    const sync = () => setS(readStudio());
    sync();
    window.addEventListener(EVT, sync); window.addEventListener("storage", sync);
    return () => { window.removeEventListener(EVT, sync); window.removeEventListener("storage", sync); };
  }, []);
  return s;
}

/** Songs whose title, artist or album has every word asked for; title matches come first. */
export function searchTracks<T extends NewTrack>(tracks: readonly T[], query: string): T[] {
  const words = fold(query).split(" ").filter(Boolean);
  if (!words.length) return [];
  const hits = tracks.filter(t => { const text = fold(`${t.title} ${t.artist} ${t.album ?? ""}`); return words.every(w => text.includes(w)); });
  const first = (t: T) => Number(fold(t.title).startsWith(words[0]!));
  return [...hits].sort((x, y) => first(y) - first(x));
}

/** Parses pasted lines: "Artist - Title", "Title, Artist" CSV (with optional header), "Artist; Title", or M3U "#EXTINF:123,Artist - Title". */
export function parseSongList(text: string): { title: string; artist: string }[] {
  const out: { title: string; artist: string }[] = [];
  for (let line of text.split(/\r?\n/)) {
    line = line.trim();
    if (!line || line === "#EXTM3U") continue;
    const ext = line.match(/^#EXTINF:[^,]*,(.*)$/i);
    if (ext) line = ext[1]!.trim();
    else if (line.startsWith("#") || /\.(mp3|m4a|flac|wav)$/i.test(line)) continue;
    if (/^"?(title|track|song)"?\s*[,;]\s*"?artist/i.test(line) || /^"?artist"?\s*[,;]\s*"?(title|track|song)/i.test(line)) continue;
    const unq = (s: string) => s.trim().replace(/^"|"$/g, "").trim();
    let m = line.match(/^(.+?)\s+[-–—]\s+(.+)$/);
    if (m) { out.push({ artist: unq(m[1]!), title: unq(m[2]!) }); continue; }
    m = line.match(/^(.+?)\s*;\s*(.+)$/);
    if (m) { out.push({ artist: unq(m[1]!), title: unq(m[2]!) }); continue; }
    m = line.match(/^(.+?)\s*,\s*(.+?)(,.*)?$/);
    if (m) { out.push({ title: unq(m[1]!), artist: unq(m[2]!) }); continue; }
  }
  return out.filter(t => t.title && t.artist);
}

/** Recognises a public Spotify or YouTube link without any API. */
export function parseMusicLink(url: string): { source: "spotify" | "youtube"; kind: "track" | "playlist" | "album"; id: string } | null {
  const sp = url.match(/open\.spotify\.com\/(?:intl-[a-z]+\/)?(track|playlist|album)\/([A-Za-z0-9]{10,})/);
  if (sp) return { source: "spotify", kind: sp[1] as "track" | "playlist" | "album", id: sp[2]! };
  const yl = url.match(/(?:youtube\.com|music\.youtube\.com)\/.*[?&]list=([\w-]+)/);
  if (yl) return { source: "youtube", kind: "playlist", id: yl[1]! };
  const yv = url.match(/(?:youtu\.be\/|youtube\.com\/watch\?v=)([\w-]{6,})/);
  if (yv) return { source: "youtube", kind: "track", id: yv[1]! };
  return null;
}

/** Matches parsed lines to the catalogue so known songs keep their art and Spotify preview. */
export function matchCatalog(rows: { title: string; artist: string }[], catalog: StudioTrack[]): Omit<StudioTrack, "id">[] {
  return rows.map(r => {
    const hit = catalog.find(c => sameSong(c, r));
    if (hit) { const { id: _id, ...rest } = hit; return rest; }
    return { title: r.title, artist: r.artist };
  });
}

export type TrackLookup = { status: "found"; song: NewTrack } | { status: "missing" } | { status: "unavailable" };
/** A Spotify track's title and cover from its free public oEmbed (no API key), and its artist from `artistOf`. It tells a song
 *  Spotify doesn't have from Spotify not answering, because only the second is worth trying again. */
export async function lookUpTrack(id: string, artistOf: (id: string) => Promise<string | null>, fetcher: typeof fetch = fetch): Promise<TrackLookup> {
  try {
    const [r, artist] = await Promise.all([fetcher(`https://open.spotify.com/oembed?url=${encodeURIComponent(`https://open.spotify.com/track/${id}`)}`), artistOf(id).catch(() => null)]);
    if (r.status === 400 || r.status === 404) return { status: "missing" };
    if (!r.ok) return { status: "unavailable" };
    const j = await r.json() as { title?: string; thumbnail_url?: string };
    if (!j.title) return { status: "missing" };
    return { status: "found", song: { title: j.title.trim(), artist: artist?.trim() || NO_ARTIST, spotify: id, pasted: true, ...(j.thumbnail_url?.startsWith("https://") ? { art: j.thumbnail_url } : {}) } };
  } catch { return { status: "unavailable" }; }
}

/** After the Storm and Doja carry Spotify IDs that Spotify no longer knows, so they would sit silent on the bar. */
export const UNPLAYABLE: ReadonlySet<string> = new Set(["c3", "c8"]);
const DEAD = new Set(CATALOG.filter(t => UNPLAYABLE.has(t.id)).map(t => t.spotify));
export const playable = (t: NewTrack) => Boolean(t.spotify) && !DEAD.has(t.spotify);

/** A Studio song as the listening room's player bar plays it, or null when it has no Spotify track to play. */
export function studioMix(track: StudioTrack): MixSong | null {
  if (!track.spotify) return null;
  return { caption: `${track.title} — ${track.artist}`, title: track.title, artist: track.artist, art: track.art ?? "", alt: `Cover art for ${track.title} by ${track.artist}`, link: `https://open.spotify.com/track/${track.spotify}` };
}

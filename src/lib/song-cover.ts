// Album art for a song that was only typed in, from Apple's public music search. A cover counts only when the artist and the
// title are the ones asked for, so a tribute or a cover version never stands in. Apple asks that its artwork link back to it.
export type TypedSong = { title: string; artist: string };
/** `of` names what the cover shows; `link` opens the song, or the artist when no song was named. `meant` is the artist's
 *  real name when it was typed with a slip. */
export type SongCover = { art: string; link: string; of: string; meant?: string };
export type AppleResult = { artistId?: number; trackName?: string; artistName?: string; collectionName?: string; artworkUrl100?: string; trackViewUrl?: string; artistViewUrl?: string };

/** Letters and numbers only, so "DANCE..." and "Dance" are the same title. */
export const fold = (text: string) => text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const bare = (title: string) => fold(title.replace(/\([^)]*\)|\[[^\]]*\]/g, " ").replace(/\s(?:feat|ft)\.?\s.*$/i, "")) || fold(title);
/** "Tyla, Gunna & Skillibeng" is a song by each of them. */
const credits = (artist: string) => [artist, ...artist.split(/\s*[,&+]\s*|\s+(?:x|and|feat\.?|ft\.?|featuring)\s+/i)].map(fold).filter(Boolean);
const https = (url: string | undefined) => (url?.startsWith("https://") ? url : undefined);

/** One search for one song. An artist typed in alone has their name as the title and no artist. */
export const coverQuery = ({ title, artist }: TypedSong) => new URLSearchParams({ term: `${title} ${artist}`.trim(), media: "music", entity: "song", country: "US", limit: "25", ...(artist ? {} : { attribute: "artistTerm" }) });

export function pickCover(results: readonly AppleResult[], { title, artist }: TypedSong): SongCover | null {
  const by = credits(artist || title), wanted = bare(title);
  const plainFirst = [...results].sort((a, b) => Number(fold(b.trackName ?? "") === fold(title)) - Number(fold(a.trackName ?? "") === fold(title))); // before its edits and remixes
  for (const r of plainFirst) {
    if (!r.artistName || !r.trackName || !credits(r.artistName).some(name => by.includes(name))) continue;
    if (artist && bare(r.trackName) !== wanted) continue;
    const art = https(r.artworkUrl100), link = https(artist ? r.trackViewUrl : r.artistViewUrl ?? r.trackViewUrl);
    if (art && link) return { art: art.replace(/\/\d+x\d+bb\./, "/600x600bb."), link, of: r.collectionName || r.trackName };
  }
  return null;
}

/** The artist's own number at Apple, for reading their catalog when the search has their name but not the song. */
export const artistIdIn = (results: readonly AppleResult[], artist: string) => results.find(r => r.artistId && fold(r.artistName ?? "") === fold(artist) && fold(artist))?.artistId ?? null;

/** How many letters to add, drop, change or swap to get from one name to the other. */
function slips(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    const same = a[i - 1] === b[j - 1] ? 0 : 1;
    d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + same);
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i]![j] = Math.min(d[i]![j]!, d[i - 2]![j - 2]! + 1);
  }
  return d[a.length]![b.length]!;
}

/** The artist a misspelled name was meant for ("Slayyter" is Slayyyter), from Apple's search for that name. Null when someone
 *  has the name as typed, or when it is too short or too far off to be sure. */
export function meantArtist(results: readonly AppleResult[], typed: string): string | null {
  const name = fold(typed), allowed = name.length >= 8 ? 2 : name.length >= 5 ? 1 : 0;
  if (!allowed || results.some(r => credits(r.artistName ?? "").includes(name))) return null;
  const near = results.flatMap(r => (r.artistName ? [{ artist: r.artistName, off: slips(name, fold(r.artistName)) }] : [])).sort((a, b) => a.off - b.off)[0];
  return near && near.off <= allowed ? near.artist : null;
}

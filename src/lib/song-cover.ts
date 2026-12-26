// Album art for a song that was only typed in, from Apple's public music search. A cover counts only when the artist and the
// title are the ones asked for, so a tribute or a cover version never stands in. Apple asks that its artwork link back to it.
export type TypedSong = { title: string; artist: string };
/** `of` names what the cover shows; `link` opens the song, or the artist when no song was named. */
export type SongCover = { art: string; link: string; of: string };
export type AppleResult = { trackName?: string; artistName?: string; collectionName?: string; artworkUrl100?: string; trackViewUrl?: string; artistViewUrl?: string };

const fold = (text: string) => text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const bare = (title: string) => fold(title.replace(/\([^)]*\)|\[[^\]]*\]/g, " ").replace(/\s(?:feat|ft)\.?\s.*$/i, "")) || fold(title);
/** "Tyla, Gunna & Skillibeng" is a song by each of them. */
const credits = (artist: string) => [artist, ...artist.split(/\s*[,&+]\s*|\s+(?:x|and|feat\.?|ft\.?|featuring)\s+/i)].map(fold).filter(Boolean);
const https = (url: string | undefined) => (url?.startsWith("https://") ? url : undefined);

/** One search for one song. An artist typed in alone has their name as the title and no artist. */
export const coverQuery = ({ title, artist }: TypedSong) => new URLSearchParams({ term: `${title} ${artist}`.trim(), media: "music", entity: "song", country: "US", limit: "25", ...(artist ? {} : { attribute: "artistTerm" }) });

export function pickCover(results: readonly AppleResult[], { title, artist }: TypedSong): SongCover | null {
  const by = credits(artist || title), wanted = bare(title);
  for (const r of results) {
    if (!r.artistName || !r.trackName || !credits(r.artistName).some(name => by.includes(name))) continue;
    if (artist && bare(r.trackName) !== wanted) continue;
    const art = https(r.artworkUrl100), link = https(artist ? r.trackViewUrl : r.artistViewUrl ?? r.trackViewUrl);
    if (art && link) return { art: art.replace(/\/\d+x\d+bb\./, "/600x600bb."), link, of: r.collectionName || r.trackName };
  }
  return null;
}

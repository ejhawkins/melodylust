// What a shared Want List link opens: the shared song page, carrying the whole list. The first song with a Spotify track is on
// the record, the rest are a playlist to pick from, and the clothes hang underneath. The list is read from the address itself;
// only the titles of songs that were typed in go to our server, to find their covers.
import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, Play } from "lucide-react";
import { useAlbumArt } from "@/lib/album-art";
import { unpackList, type SharedItem } from "@/lib/shared-list";
import { getSongCovers, MAX_COVERS } from "@/lib/song-cover.functions";
import type { SongCover } from "@/lib/song-cover";
import { listedSong, type SharedSong as Song } from "@/lib/song-page";
import { pieceWord } from "@/lib/stylust-desk";
import { Halves, SharedSong, Word } from "./SharedSong";
import { WantButton } from "./StylustDesk";

const siteOf = (link: string) => { try { return new URL(link).hostname.replace(/^www\./, ""); } catch { return ""; } };
/** Spotify hands out the 300px cover; the same one comes at 640. */
const large = (art: string | null) => art?.replace("ab67616d00001e02", "ab67616d0000b273") ?? null;

function PlayRow({ song, on, pick }: { song: Song; on: boolean; pick: () => void }) {
  const found = useAlbumArt(song.id || null), art = song.art ?? found;
  const inside = <>
    {art ? <img src={art} alt="" width={68} height={68} loading="lazy" /> : <span className="sg-chip" aria-hidden><Halves name={song.title.slice(0, 1)} /></span>}
    <span><b className="sg-hammer">{song.title}</b>{song.artist && <span className="sg-serif">{song.artist}</span>}</span>
  </>;
  return <li>{song.id
    ? <button type="button" aria-current={on || undefined} aria-label={`Play ${song.title}${song.artist && ` by ${song.artist}`}`} onClick={pick}>{inside}<Play aria-hidden /></button>
    : <a href={song.apple ?? song.url} target="_blank" rel="noopener noreferrer" aria-label={song.apple ? `Hear ${song.title} on Apple Music` : `Find ${song.title} on Spotify`}>{inside}<ArrowUpRight aria-hidden /></a>}</li>;
}

function Piece({ piece }: { piece: SharedItem }) {
  return <li>
    <Word word={pieceWord(piece.name).word} />
    <div><p>{piece.name}</p>{piece.detail && <small>{piece.detail}</small>}
      <div className="sg-does">{piece.link && <a href={piece.link} target="_blank" rel="noopener noreferrer">{siteOf(piece.link)} <ArrowUpRight aria-hidden /></a>}<WantButton item={{ ...piece, note: "" }} variant="deskLink" /></div>
    </div>
  </li>;
}

/** The covers of the songs that were only typed in, by title and artist. */
function useCovers(songs: readonly Song[]) {
  const [covers, setCovers] = useState<ReadonlyMap<string, SongCover>>(new Map());
  useEffect(() => {
    const typed = songs.filter(s => !s.id).slice(0, MAX_COVERS);
    if (!typed.length) return;
    let live = true;
    getSongCovers({ data: { songs: typed.map(({ title, artist }) => ({ title, artist })) } }).then(found => {
      if (live) setCovers(new Map(found.flatMap((cover, i) => (cover ? [[keyOf(typed[i]!), cover] as const] : []))));
    }, () => { /* the covers made of type stay */ });
    return () => { live = false; };
  }, []); // a new list mounts afresh
  return covers;
}
const keyOf = (song: Song) => `${song.title}|${song.artist}`;

/** The song wearing the cover that was found; a misspelled artist gets their real name, and so any track the site has of theirs. */
function covered(song: Song, cover: SongCover | undefined): Song {
  if (!cover) return song;
  const named = cover.meant ? listedSong({ name: song.artist ? song.title : cover.meant, detail: song.artist ? cover.meant : "", link: "" }) : song;
  return named.id ? named : { ...named, art: cover.art, apple: cover.link, of: cover.of }; // a track brings its own cover
}

function OpenList({ items }: { items: readonly SharedItem[] }) {
  const listed = items.filter(i => i.kind === "song").map(listedSong), covers = useCovers(listed);
  const songs = listed.map(s => (s.id ? s : covered(s, covers.get(keyOf(s)))));
  const pieces = items.filter(i => i.kind === "piece");
  const [at, setAt] = useState(() => Math.max(0, songs.findIndex(s => s.id), songs.some(s => s.id) ? 0 : songs.findIndex(s => s.artist))); // one that plays, or else a named song
  const [picked, setPicked] = useState(0);
  const song = songs[at] ?? null, art = useAlbumArt(song && !song.art && song.id ? song.id : null);
  return <SharedSong song={song && { ...song, art: song.art ?? large(art) }} list={{ items, picked, children: <>
    {songs.length > 1 && <section aria-labelledby="sg-play">
      <h2 id="sg-play" className="sg-head"><em>Play</em> <Halves name="the list" /></h2>
      <ul className="sg-rows">{songs.map((s, i) => <PlayRow key={i} song={s} on={i === at} pick={() => { setAt(i); setPicked(n => n + 1); window.scrollTo({ top: 0, behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }} />)}</ul>
    </section>}
    {pieces.length > 0 && <section className="sg-wear" aria-labelledby="sg-want">
      <h2 id="sg-want" className="sg-head"><em>Wear</em> <Halves name="the list" /></h2>
      <ul className="sg-rail sg-pieces" tabIndex={0} aria-label="The clothes on the list">{pieces.map((p, i) => <Piece key={i} piece={p} />)}</ul>
    </section>}
  </> }} />;
}

export function SharedList() {
  const [read, setRead] = useState<{ code: string; items: SharedItem[] | null } | null>(null); // null while the link is being read
  useEffect(() => {
    let turn = 0;
    const open = () => { const mine = ++turn, code = window.location.hash.slice(1); void unpackList(code).then(items => { if (mine === turn) setRead({ code, items }); }); };
    open();
    window.addEventListener("hashchange", open);
    return () => { turn = -1; window.removeEventListener("hashchange", open); };
  }, []);
  if (read?.items) return <OpenList key={read.code} items={read.items} />;
  return <main className="sg sg-lost" aria-busy={!read}>{read
    ? <><h1 className="sg-title">This link has no list in it</h1><p>Part of the address may be missing. Ask for it again, or start a list of your own.</p><Link to="/home">Open Melodylust <ArrowRight aria-hidden /></Link></>
    : <p role="status">Opening the list…</p>}</main>;
}

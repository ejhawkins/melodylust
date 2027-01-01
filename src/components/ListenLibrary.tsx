import { useEffect, useId, useMemo, useRef, useState, type ImgHTMLAttributes, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Bookmark, Disc3, GitFork, Heart, ListMusic, Sunrise, PanelLeftClose, PanelLeftOpen, Plus, Shirt, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FitCompassRail, FitCompassWidget } from "@/components/FitCompassWidget";
import { GenreMark } from "@/components/GenreMark";
import { ListenContents } from "@/components/ListenContents";
import { moodVideos } from "@/components/RecordStack";
import { moodboards } from "@/components/StyleMatrix";
import { stories, type Story } from "@/data/home";
import type { MixSong } from "@/lib/listening-room";
import { blendName, mixGenres, type GenreWeights } from "@/lib/genre-shapes";
import { isFitLike } from "@/lib/fit-compass";
import { useLikes } from "@/lib/likes";
import { NAME_MAX, createPlaylist, usePlaylists } from "@/lib/playlists";
import { useStudio } from "@/lib/studio";
import { useWantList } from "@/lib/want-songs";

const KINDS = ["Playlists", "Moodboards", "Looks", "Videos", "Stories", "Capsule"] as const;
type Kind = typeof KINDS[number];
/** What a block says until the reader adds something to it. Playlists has its New playlist block instead. */
const EMPTY: Record<Exclude<Kind, "Playlists">, string> = {
  Moodboards: "Tap the heart on a moodboard to keep it here.",
  Looks: "Tap the heart on a look to keep it here.",
  Videos: "Tap the heart on a video to keep it here.",
  Stories: "Tap the heart on a story to keep it here.",
  Capsule: "Save a piece to your Want List and it joins your capsule here.",
};
/** `blend` draws the thumbnail as the row's genres in the shape lexicon. `own` marks what the reader added themselves
 *  (a like, a playlist, a saved piece), as opposed to the rows every library starts with. */
type Row = { id: string; kind: Kind; title: string; meta: string; art?: string; focus?: string; round?: boolean; swatch?: string; icon?: ReactNode; blend?: GenreWeights; own?: boolean; act: () => void };
const songCount = (n: number) => (n === 1 ? "1 song" : `${n} songs`);

/** "Your Library", the listening room's left panel, in titled blocks. Playlists: the mix, Runway Songs (its own page) and
 *  the reader's own playlists, with New playlist under them. Looks: the Want List, the style profile and liked looks.
 *  Moodboards, Videos and Stories hold only what the reader has liked (newest first), so it is their own shelf rather
 *  than the whole catalogue, with the Style Matrix leading Moodboards, and Capsule holds the pieces saved to the Want List. A block with nothing added yet says how
 *  things get there. It folds down to a rail of
 *  the reader's favourites as thumbnails: everything they have hearted, newest first. */
export function ListenLibrary({ open, onOpenChange, mix, active, nowPlaying, onPlaySong, onPlayListSong, onPlayMix, onPlaylist, onWant, onProfile, onLook, onVideo, onBoard, onRead, onContents, contentsShown, soundtrack, onCapsule, onDay, onMatrix, onFashion, runwayCard }: {
  /** Opens the full Style Matrix in the feed. */
  onMatrix: () => void;
  /** Moodboards chosen, or a hearted one tapped: the Fashion screen opens in the feed. */
  onFashion: () => void;
  /** The latest Runway Note's card, for the contents' Runway Songs chapter. */
  runwayCard?: ReactNode;
  /** The Playlists tab is open, with "Choose your soundtrack" listing them, so the library skips its contents spread. */
  contentsShown?: boolean;
  /** "Choose your soundtrack", which leads the panel while the Playlists tab is open. */
  soundtrack?: ReactNode;
  /** Playlists chosen: the playlist stage opens front and center in the feed. */
  onContents?: () => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mix: readonly MixSong[];
  /** The row the feed or Now wearing is showing. */
  active: string;
  nowPlaying?: string | undefined;
  onPlaySong: (index: number) => void;
  onPlayListSong: (id: string, index: number) => void;
  onPlayMix: () => void;
  /** Opens one of the reader's playlists in the feed (a new one opens as soon as it's made). */
  onPlaylist: (id: string) => void;
  onWant: () => void;
  /** Opens the Capsule tree in the feed: sounds, the pieces they dressed and songs to play next. */
  onCapsule: () => void;
  /** Opens Build a day: a one-day playlist from the reader's taste profile. */
  onDay: () => void;
  onProfile: () => void;
  onLook: (index: number) => void;
  onVideo: (index: number) => void;
  onBoard: (id: string) => void;
  onRead: (story: Story) => void;
}) {
  const [kind, setKind] = useState<Kind | null>(null);
  const saved = useWantList();
  const likes = useLikes();
  const playlists = usePlaylists();
  const studio = useStudio();
  const blend = useMemo(() => mixGenres(mix), [mix]);
  // Each playlist's own shape, from the genres of the songs in it.
  const blends = useMemo(() => new Map(playlists.map(p => [p.id, mixGenres(p.songs.flatMap(c => mix.filter(s => s.caption === c)))])), [playlists, mix]);
  const navigate = useNavigate();
  const latest = [...saved].reverse().find(item => item.image)?.image;
  // A playlist, runway or fashion like has no page of its own, so its row goes to the feed's Your favourites shelf.
  const toFavourites = () => document.getElementById("ls-favs")?.scrollIntoView({ behavior: "smooth", block: "start" });
  const toStudio = () => document.querySelector(".ls-studio")?.scrollIntoView({ behavior: "smooth", block: "start" });
  const rows: Row[] = [
    { id: "mix", kind: "Playlists", title: "The Autumn Mix", meta: `Playlist · ${songCount(mix.length)}`, blend, act: onPlayMix },
    { id: "runway-songs", kind: "Playlists", title: "Runway Songs", meta: "Playlist · Fashion-show soundtracks", icon: <Disc3 />, act: () => void navigate({ to: "/runway-songs" }) },
    ...playlists.map((p): Row => ({ id: `playlist-${p.id}`, kind: "Playlists", title: p.name, meta: `Your playlist · ${songCount(p.songs.length)}`, blend: blends.get(p.id) ?? {}, own: true, act: () => onPlaylist(p.id) })),
    // The reader's saved songs, in the feed's My Songs, and the playlists made there, so a song added there shows up here too.
    ...(studio.saved.length ? [{ id: "my-songs", kind: "Playlists", title: "My Songs", meta: `Saved songs · ${studio.saved.length}`, icon: <Heart />, own: true, act: toStudio } satisfies Row] : []),
    ...studio.playlists.map((p): Row => ({ id: `studio-${p.id}`, kind: "Playlists", title: p.name, meta: `Studio playlist · ${songCount(p.trackIds.length)}`, icon: <ListMusic />, own: true, act: toStudio })),
    { id: "want", kind: "Looks", title: "Want List", meta: `Saved pieces and songs · ${saved.length}`, ...(latest ? { art: latest } : {}), act: onWant },
    { id: "profile", kind: "Looks", title: "Style profile", meta: "Curator dossier · Style DNA", icon: <SlidersHorizontal />, act: onProfile },
    { id: "day", kind: "Looks", title: "Build a day", meta: "Playlist · From your taste profile", icon: <Sunrise />, act: onDay },
    // The liked items, newest first. A like whose item is gone (a song left the mix, a story was retired) is skipped.
    ...likes.flatMap(l => likeRow(l)),
    // The capsule: its tree first, then every piece saved to the Want List, newest first. A piece opens the tree too.
    { id: "capsule", kind: "Capsule", title: "The Capsule map", meta: "Sound · Style · Play next", icon: <GitFork />, act: onCapsule },
    ...[...saved].reverse().filter(item => item.kind === "piece").map((item): Row => ({ id: `piece-${item.id}`, kind: "Capsule", title: item.name, meta: item.detail ? `Piece · ${item.detail}` : "Piece", ...(item.image ? { art: item.image } : {}), icon: <Shirt />, own: true, act: onCapsule })),
  ];
  const favourites = likes.flatMap((like): Row[] => {
    const row = likeRow(like);
    if (row.length || like.kind === "look" || like.kind === "video" || like.kind === "board" || like.kind === "story") return row;
    return [{ id: `fav-${like.kind}-${like.key}`, kind: "Looks", title: like.title ?? like.key, meta: like.sub ?? "", ...(like.image ? { art: like.image } : {}), icon: <Heart />, own: true, act: toFavourites }];
  });
  function likeRow(like: (typeof likes)[number]): Row[] {
      if (like.kind === "look") {
        const i = mix.findIndex(song => song.caption === like.key);
        const song = mix[i];
        return song ? [{ id: `look-${i}`, kind: "Looks", title: `The ${song.title} look`, meta: `Look · ${song.artist}`, art: song.art, own: true, act: () => onLook(i) }] : [];
      }
      if (like.kind === "video") {
        const i = moodVideos.findIndex(video => video.id === like.key);
        const video = moodVideos[i];
        return video ? [{ id: `video-${i}`, kind: "Videos", title: video.title, meta: `Video · ${video.artist}`, art: video.cover, own: true, act: () => onVideo(i) }] : [];
      }
      if (like.kind === "board") {
        const board = moodboards.find(b => b.id === like.key);
        return board ? [{ id: `board-${board.id}`, kind: "Moodboards", title: board.title, meta: `Moodboard · ${board.genres.join(", ")}`, ...(board.images[0] ? { art: board.images[0].src, focus: board.images[0].focus } : {}), ...(board.palette[0] ? { swatch: board.palette[0] } : {}), round: true, own: true, act: () => onBoard(board.id) }] : [];
      }
      // A look hearted on the full Style Matrix is a moodboard too, and its row opens the Fashion screen, which leads with the matrix.
      if (isFitLike(like)) return [{ id: `fav-${like.kind}-${like.key}`, kind: "Moodboards", title: like.title ?? like.key, meta: like.sub ? `Moodboard · ${like.sub}` : "Moodboard", ...(like.image ? { art: like.image } : {}), icon: <Heart />, round: true, own: true, act: onFashion }];
      // Hearted playlists and runway songs sit with Playlists, hearted fashion with Looks; each opens Your favourites.
      if (like.kind === "playlist" || like.kind === "runway" || like.kind === "fashion") {
        const label = like.kind === "playlist" ? "Saved playlist" : like.kind === "runway" ? "Runway" : "Fashion";
        return [{ id: `fav-${like.kind}-${like.key}`, kind: like.kind === "fashion" ? "Looks" : "Playlists", title: like.title ?? like.key, meta: like.sub ? `${label} · ${like.sub}` : label, ...(like.image ? { art: like.image } : {}), icon: <Heart />, own: true, act: toFavourites }];
      }
      // A saved house opens its own page.
      if (like.kind === "house") return [{ id: `fav-house-${like.key}`, kind: "Looks", title: like.title ?? like.key, meta: like.sub ? `House · ${like.sub}` : "House", icon: <Bookmark />, own: true, act: () => void navigate({ to: "/house/$id", params: { id: like.key } }) }];
      const story = stories.find(st => String(st.id) === like.key);
      return story ? [{ id: `story-${story.id}`, kind: "Stories", title: story.title, meta: `Story · ${story.category}`, art: story.image, own: true, act: () => onRead(story) }] : [];
  }
  // Every block in the filters' order (or just the one chosen), each under its own title, even before it holds anything.
  // The contents spread above lists the mix, Runway Songs and the reader's playlists, so the Playlists block below it holds
  // only what the spread doesn't: Studio playlists and hearted playlists and runway songs, and shows only when there are some.
  const groups = KINDS.filter(k => !kind || k === kind).map(k => ({ kind: k, rows: rows.filter(row => row.kind === k) }));

  const thumb = (row: Row) => row.blend
    ? <GenreMark genres={row.blend} title={`${row.title}: ${blendName(row.blend) || "no songs yet"}, blended into one shape`} className="ls-thumb" />
    : row.art
    ? <PhotoOr swatch={row.swatch} className="ls-thumb" data-round={row.round === true} src={row.art} alt="" width={48} height={48} loading="lazy" style={row.focus ? { objectPosition: row.focus } : undefined} />
    : <span className="ls-thumb ls-thumb-empty" aria-hidden>{row.icon ?? <Bookmark />}</span>;
  const item = (row: Row, rail: boolean) => {
    const body = rail ? thumb(row) : <>{thumb(row)}<span className="ls-row-text"><span className="ls-row-title">{row.title}</span>{" "}<span className="ls-row-meta">{row.meta}</span></span></>;
    const label = rail ? { "aria-label": row.title, title: row.title } : {};
    return <li key={row.id}><Button variant="listenRow" size="block" className={rail ? "" : "w-full"} data-active={active === row.id} onClick={row.act} {...label}>{body}</Button></li>;
  };

  return (
    <nav id="ls-runway-report" className="ls-panel ls-left" data-open={open} aria-label="Your library">
      {open ? <>
        <div className="ls-lib-head">
          <div className="ls-lib-title">
            <Button variant="listenIcon" size="round" aria-label="Collapse your library" title="Collapse your library" onClick={() => onOpenChange(false)}><PanelLeftClose /></Button>
            <h2>Runway Report</h2>
            {/* Phones: the Style profile sits beside Runway Report, set like the Want List (the top bar's copy is hidden there). */}
            <Button variant="listenSolid" size="bar" className="ls-want-btn ls-style-btn ls-show-sm" aria-expanded={active === "profile"} onClick={onProfile}><span>Style profile</span></Button>
          </div>
          <div className="ls-filters" role="group" aria-label="Filter your library">
            {KINDS.map(k => <Button key={k} variant="listenFilter" size="chip" aria-pressed={kind === k} onClick={() => { if (k === "Playlists" && kind !== k) onContents?.(); if (k === "Moodboards" && kind !== k) onFashion(); setKind(current => (current === k ? null : k)); }}>{k}</Button>)}
          </div>
        </div>
        <div className="ls-scroll">
        {soundtrack && (!kind || kind === "Playlists") && <div className="ls-lib-soundtrack">{soundtrack}</div>}
        {!contentsShown && (!kind || kind === "Playlists") && <ListenContents mix={mix} playlists={playlists} nowPlaying={nowPlaying} onPlayMix={onPlaySong} onPlayList={onPlayListSong}
          onRunway={() => void navigate({ to: "/runway-songs" })} onPlaylist={onPlaylist} footer={<NewPlaylist onCreated={onPlaylist} />} runwayCard={runwayCard} />}
        <ul>
          {groups.map(group => (group.kind === "Playlists" ? { ...group, rows: group.rows.filter(row => row.id.startsWith("studio-") || row.id.startsWith("fav-")) } : group)).filter(group => group.kind !== "Playlists" || group.rows.length > 0).map(group => (
            <li key={group.kind} className="ls-lib-group">
              <h3 className="ls-lib-kind">{group.kind}</h3>
              {group.kind === "Moodboards" && <FitCompassWidget onOpen={onMatrix} />}
              {group.rows.length > 0 && <ul>{group.rows.map(row => item(row, false))}</ul>}
              {group.kind !== "Playlists" && !group.rows.some(row => row.own) && <p className="ls-lib-hint">{EMPTY[group.kind]}</p>}
            </li>
          ))}
        </ul>
        </div>
      </> : <>
        <div className="ls-rail-head">
          <Button variant="listenIcon" size="round" aria-label="Expand your library" title="Expand your library" onClick={() => onOpenChange(true)}><PanelLeftOpen /></Button>
          <button type="button" className="ls-rail-label" tabIndex={-1} aria-hidden="true" onClick={() => onOpenChange(true)}>Runway Report</button>
          <FitCompassRail onOpen={onMatrix} />
          <Button variant="listenSolid" size="bar" className="ls-want-btn ls-style-btn ls-show-sm" aria-expanded={active === "profile"} onClick={onProfile}><span>Style profile</span></Button>
        </div>
        {favourites.length > 0
          ? <ul className="ls-scroll ls-rail" aria-label="Your favorites">{favourites.map(row => item(row, true))}</ul>
          : <p className="ls-rail-empty" title="Tap a heart and your favorites show here"><Heart aria-hidden /><span className="sr-only">Tap a heart and your favorites show here.</span></p>}
      </>}
    </nav>
  );
}

/** The dashed block under the playlists. New playlist opens a name field; the playlist it makes opens in the feed, ready
 *  for songs. Escape or Cancel closes the field again. */
function NewPlaylist({ onCreated }: { onCreated: (id: string) => void }) {
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");
  const field = useId();
  const close = () => { setNaming(false); setName(""); };
  if (!naming) {
    return <div className="ls-lib-new"><Button variant="listenNew" size="cta" onClick={() => setNaming(true)}><Plus aria-hidden />New playlist</Button></div>;
  }
  return (
    <form className="ls-lib-new ls-lib-new-form" onSubmit={e => { e.preventDefault(); const made = createPlaylist(name); close(); onCreated(made.id); }}>
      <label htmlFor={field} className="ls-lib-new-label">Name your playlist</label>
      <input id={field} className="ls-lib-new-input" value={name} maxLength={NAME_MAX} placeholder="My playlist" autoComplete="off" autoFocus
        onChange={e => setName(e.target.value)} onKeyDown={e => { if (e.key === "Escape") close(); }} />
      <div className="ls-lib-new-actions">
        <Button type="submit" variant="listenSolid" size="chip">Create</Button>
        <Button type="button" variant="listenOutline" size="chip" onClick={close}>Cancel</Button>
      </div>
    </form>
  );
}

/** A photo that gives way to a flat swatch when it can't load: the moodboards' photos live on
 *  Lovable's file host, which answers 404 anywhere else. A load that failed before hydration counts too. */
export function PhotoOr({ swatch, alt = "", ...img }: ImgHTMLAttributes<HTMLImageElement> & { swatch?: string | undefined; "data-round"?: boolean }) {
  const ref = useRef<HTMLImageElement>(null);
  const [broken, setBroken] = useState(false);
  useEffect(() => { const el = ref.current; if (el?.complete && el.naturalWidth === 0) setBroken(true); }, []);
  if (broken) return <span className={img.className} data-round={img["data-round"]} style={{ ...img.style, background: swatch }} {...(alt ? { role: "img", "aria-label": alt } : { "aria-hidden": true })} />;
  return <img ref={ref} alt={alt} {...img} onError={() => setBroken(true)} />;
}

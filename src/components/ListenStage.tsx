import { useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";
import { Check, ChevronLeft, Copy, LoaderCircle, Pause, Pencil, Play, Plus, Radio, RotateCcw, Shuffle } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { LexiconForm } from "@/components/LexiconForm";
import { LikeButton } from "@/components/LikeButton";
import { spotifyTrackId, useAlbumArt } from "@/lib/album-art";
import type { RoomPlaylist } from "@/lib/flow-playlists";
import { lexiconEntry, mixGenres } from "@/lib/genre-shapes";
import type { MixSong } from "@/lib/listening-room";
import { flowStrip, type FlowAct, type SoundPhase } from "@/lib/playlist-flow";
import { copyPlaylist, saveSong, savedCopy, useStudio } from "@/lib/studio";

const songCount = (n: number) => `${n} ${n === 1 ? "song" : "songs"}`;
/** How many songs a playlist's page opens with. */
const FIRST = 8;

/** The artists on a playlist, each once, in running order. */
export const artistsOf = (songs: readonly MixSong[]) => [...new Set(songs.map(s => s.artist))];
/** "Slayyyter, BIA, ADÉLA and more" */
export function featuring(songs: readonly MixSong[], show = 3): string {
  const names = artistsOf(songs);
  if (names.length > show) return `${names.slice(0, show).join(", ")} and more`;
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0] ?? "";
}

/** What a playlist's songs look like in the shape lexicon; null when none of them has a genre on file. */
const lexiconOf = (songs: readonly MixSong[]) => {
  const genres = mixGenres(songs), entry = lexiconEntry(genres);
  return entry && { genres, ...entry };
};

/** A cover made of its title, one word to a line and as large as the square allows, over its genres' molded shape. */
function TypeCover({ title, tone, songs }: { title: string; tone: number; songs: readonly MixSong[] }) {
  const lexicon = useMemo(() => lexiconOf(songs), [songs]);
  const words = title.split(/[\s-]+/).filter(Boolean);
  const size = { "--n": Math.max(...words.map(w => [...w].length)), "--lines": words.length } as CSSProperties;
  return <span className="ps-cover" data-tone={tone % 4} style={size} aria-hidden>{lexicon && <LexiconForm genres={lexicon.genres} />}<span className="ps-cover-words">{words.map((w, i) => <span key={i}>{w}</span>)}</span></span>;
}

type Sound = { current: string | null; phase: SoundPhase; silent: boolean; onAct: (act: FlowAct["kind"], id: string) => void };

/** The round lime button: listens to, pauses, resumes or retries one playlist, by name. */
function PlayRound({ list, current, phase, silent, onAct }: Sound & { list: RoomPlaylist }) {
  const { state, act } = flowStrip({ id: list.id, title: list.title, songs: list.songs.length }, current, phase, silent);
  if (!act && state !== "loading") return null;
  const Icon = !act ? LoaderCircle : act.kind === "pause" ? Pause : act.kind === "retry" ? RotateCcw : Play;
  const verb = !act ? "Starting" : act.kind === "listen" ? "Listen to" : act.label;
  return (
    <Button variant="listenPlay" size="round" className="ps-play" aria-label={`${verb} ${list.title}`} aria-disabled={act ? undefined : true} onClick={() => { if (act) onAct(act.kind, list.id); }}>
      <Icon aria-hidden className={act ? undefined : "kp-wait"} />
    </Button>
  );
}

/** The centre of the Playlists tab. Home: the season's playlist set in type, then the Runway Radio stations. Once a playlist
 *  is chosen, here or in the list: its own page, with every song. Opening a page is a choice, so it never makes a sound. */
export function ListenStage({ playlists, stations, chosen, onChoose, song, onPlaySong, onShuffle, onEdit, compact = false, ...sound }: Sound & {
  playlists: readonly RoomPlaylist[];
  stations: readonly RoomPlaylist[];
  chosen: string | null;
  onChoose: (id: string | null) => void;
  /** The song in the player. */
  song: MixSong;
  onPlaySong: (id: string, index: number) => void;
  onShuffle: (id: string) => void;
  /** Opens one of the reader's own library playlists where its songs are added and taken off. */
  onEdit: (id: string) => void;
  /** Under the soundtrack list (phones, or the left panel folded): leaves out what the list above it already says. */
  compact?: boolean;
}) {
  const root = useRef<HTMLElement>(null), heading = useRef<HTMLHeadingElement>(null), moved = useRef(false), was = useRef(chosen);
  const list = [...playlists, ...stations].find(p => p.id === chosen);
  // A page opened from here takes the focus its card had; one opened from the list leaves the focus in the list.
  useEffect(() => {
    if (was.current === chosen) return;
    was.current = chosen;
    if (!compact) root.current?.closest(".ls-center")?.scrollTo({ top: 0 });
    if (moved.current) heading.current?.focus({ preventScroll: !compact });
    moved.current = false;
  }, [chosen, compact]);
  const go = (id: string | null) => { moved.current = true; onChoose(id); };
  const lead = playlists.find(p => p.id === "mix");
  const artists = lead ? artistsOf(lead.songs) : [];
  // The mix's own shape, or, while it plays, the shape of the song that is on.
  const onAir = sound.current === "mix" && sound.phase === "playing" ? song : null;
  const leadShape = useMemo(() => (onAir && lexiconOf([onAir])) || lexiconOf(lead?.songs ?? []), [onAir, lead]);
  const live = sound.current === "mix" && sound.phase === "playing" ? song.artist : null;
  const shapeNote = leadShape && <p className="ps-shape-note"><em>{leadShape.name}</em> {leadShape.why}</p>;

  return (
    <section ref={root} className="ps" data-compact={compact} aria-label={list ? list.title : "Playlist home"}>
      {list ? <PlaylistPage key={list.id} list={list} tone={stations.includes(list) ? stations.indexOf(list) : 0} heading={heading} song={song} compact={compact} onBack={() => go(null)} onOpen={go} onPlaySong={onPlaySong} onShuffle={onShuffle} onEdit={onEdit} {...sound} /> : <>
        {lead && !compact && (
          <div className="ps-hero">
            {leadShape && <LexiconForm genres={leadShape.genres} className="ps-hero-form" />}
            {/* The artists are the picture. The one now playing lights up, and only then. */}
            <p className="ps-names" aria-hidden data-live={live !== null}>{artists.map(name => <span key={name} data-on={name === live} style={{ "--n": [...name].length } as CSSProperties}>{name}</span>)}</p>
            <div className="ps-hero-foot">
              <div className="ps-hero-text">
                <p className="ps-label">Playlist</p>
                <h2 ref={heading} tabIndex={-1} className="ps-title"><button type="button" onClick={() => go(lead.id)}>{lead.title}</button></h2>
                <p className="ps-dek">Featuring {featuring(lead.songs)}</p>
                {shapeNote}
              </div>
              <PlayRound list={lead} {...sound} />
            </div>
          </div>
        )}
        {leadShape && compact && (
          <div className="ps-shape-band">
            <LexiconForm genres={leadShape.genres} />
            <div><p className="ps-label">{onAir ? `The shape of ${onAir.title}` : "The shape of the mix"}</p>{shapeNote}</div>
          </div>
        )}
        {stations.length > 0 && (
          <div className="ps-stations">
            <div className="ps-stations-head">
              <h3 ref={compact ? heading : undefined} tabIndex={-1} className="ps-h3">Stations from Runway Radio</h3>
              <Button asChild variant="listenSave" size="cta"><Link to="/radio">See more</Link></Button>
            </div>
            <ul className="ps-row">
              {stations.map((s, i) => (
                <li key={s.id}>
                  <button type="button" className="ps-card" onClick={() => go(s.id)}>
                    <TypeCover title={s.name ?? s.title} tone={i} songs={s.songs} />
                    <span className="ps-badge" aria-hidden><Radio /></span>
                    <span className="ps-card-name">{s.title}</span>{" "}
                    <span className="ps-card-meta">{sound.current === s.id && sound.phase === "playing" ? "Playing" : songCount(s.songs.length)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </>}
    </section>
  );
}

function PlaylistPage({ list, tone, heading, song, compact, onBack, onOpen, onPlaySong, onShuffle, onEdit, ...sound }: Sound & {
  list: RoomPlaylist; tone: number; heading: RefObject<HTMLHeadingElement | null>; song: MixSong; compact: boolean;
  onBack: () => void; onOpen: (id: string) => void; onPlaySong: (id: string, index: number) => void; onShuffle: (id: string) => void; onEdit: (id: string) => void;
}) {
  const [all, setAll] = useState(false);
  const [copied, setCopied] = useState<{ text: string; id?: string } | null>(null);
  const entry = useMemo(() => lexiconOf(list.songs), [list.songs]);
  const ours = list.kind !== "own" && list.kind !== "studio";
  const here = sound.current === list.id && (sound.phase === "playing" || sound.phase === "paused");
  const edit = list.kind === "own" && <Button variant="listenSave" size="cta" onClick={() => onEdit(list.source)}><Pencil aria-hidden />Edit songs</Button>;
  const copy = () => {
    const made = copyPlaylist(list.title, list.songs);
    setCopied(made ? { id: `studio-${made.id}`, text: `Copied as “${made.name}”. Add or remove songs in My Songs below.` } : { text: "This browser isn’t keeping anything right now, so the copy wasn’t made." });
  };
  return <>
    <button type="button" className="ps-back" onClick={onBack}><ChevronLeft aria-hidden />Playlist home</button>
    <header className="ps-head">
      {!compact && <TypeCover title={list.name ?? list.title} tone={tone} songs={list.songs} />}
      <div className="ps-head-text">
        <p className="ps-label">{list.kind === "station" ? "Station" : ours ? "Playlist" : "Your playlist"} · {songCount(list.songs.length)}</p>
        <h2 ref={heading} tabIndex={-1} className="ps-title">{list.title}</h2>
        {list.dek && <p className="ps-dek">{list.dek}</p>}
        {entry && <p className="ps-shape-note"><em>{entry.name}</em> {entry.why}</p>}
      </div>
    </header>
    {list.songs.length === 0 ? <><p className="ps-why">{list.why}</p>{edit && <div className="ps-acts">{edit}</div>}</> : <>
      <div className="ps-acts">
        {list.songs.length > 1 && !sound.silent && <Button variant="listenSave" size="cta" onClick={() => onShuffle(list.id)}><Shuffle aria-hidden />Shuffle</Button>}
        <LikeButton kind="playlist" id={list.kind === "own" ? list.source : list.id} name={list.title} sub={songCount(list.songs.length)} className="ps-like" />
        {edit}
        {ours && <Button variant="listenSave" size="cta" onClick={copy}><Copy aria-hidden />Make a copy</Button>}
        {!compact && <PlayRound list={list} {...sound} />}
      </div>
      <p className="ps-note" role="status">{copied?.text}</p>
      {copied?.id && <button type="button" className="ps-link" onClick={() => onOpen(copied.id!)}>Open the copy</button>}
      <ol className="ps-songs">
        {(all ? list.songs : list.songs.slice(0, FIRST)).map((s, i) => {
          const on = here && s.link === song.link;
          return <SongRow key={`${s.link}-${i}`} song={s} on={on} playing={on && sound.phase === "playing"} onPlay={() => (on ? sound.onAct(sound.phase === "playing" ? "pause" : "resume", list.id) : onPlaySong(list.id, i))} />;
        })}
      </ol>
      {!all && list.songs.length > FIRST && <button type="button" className="ps-link" onClick={() => setAll(true)}>Show all {list.songs.length} songs</button>}
    </>}
  </>;
}

function SongRow({ song, on, playing, onPlay }: { song: MixSong; on: boolean; playing: boolean; onPlay: () => void }) {
  const id = spotifyTrackId(song.link);
  const found = useAlbumArt(song.art ? null : id), art = song.art || found;
  const studio = useStudio();
  const entry = { title: song.title, artist: song.artist, ...(id ? { spotify: id } : {}), ...(art ? { art } : {}) };
  const saved = Boolean(savedCopy(studio, entry));
  const [failed, setFailed] = useState(false);
  return (
    <li className="ps-song" data-on={on}>
      <button type="button" className="ps-song-play" aria-label={`${playing ? "Pause" : on ? "Resume" : "Play"} ${song.title} by ${song.artist}`} onClick={onPlay}>
        <span className="ps-song-art">{art && <img src={art} alt="" width={64} height={64} loading="lazy" />}<span className="ps-song-icon">{playing ? <Pause aria-hidden /> : <Play aria-hidden />}</span></span>
        <span className="ps-song-text"><span className="ps-song-title">{song.title}</span><span className="ps-song-artist">{failed ? "Couldn’t save in this browser" : on ? `${playing ? "Playing" : "Paused"} · ${song.artist}` : song.artist}</span></span>
      </button>
      <button type="button" className="ps-save" data-saved={saved} aria-disabled={saved || undefined} aria-label={saved ? `${song.title} is in My Songs` : `Save ${song.title} to My Songs`} onClick={() => { if (!saved) setFailed(saveSong(entry).status === "failed"); }}>{saved ? <Check aria-hidden /> : <Plus aria-hidden />}</button>
    </li>
  );
}

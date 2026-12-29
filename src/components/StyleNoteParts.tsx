// How a Style Note looks: on the page as an excerpt, and in full. The preview and the published note are drawn by the same
// StyleNoteFull, so what a reader checks before sending is what everyone else would see.
import { useState } from "react";
import { ArrowRight, Bookmark, Music2, Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { stories, type Story } from "@/data/home";
import { spotifyUri } from "@/lib/editorial-home";
import { toggleSavedNote, useSavedNotes } from "@/lib/saved-notes";
import { sameSong } from "@/lib/studio";
import { ANGLES, angleOf, captionOf, connectionOf, excerptOf, songOfNote } from "@/lib/style-notes";
import type { StylingNoteView } from "@/lib/styling-notes.functions";
import { addWish } from "@/lib/wishlist";
import { usePlayerIfAny } from "./editorial/EditorialPlayer";

export type ReadStory = (story: Story) => void;
/** What a note needs to be drawn; a preview has all of it before it has an id. */
export type NoteFace = Pick<StylingNoteView, "kind" | "angle" | "topic" | "title" | "styling_idea" | "extra_notes" | "author_display_name" | "tags" | "song_artist" | "song_track" | "song_reason" | "photo_alts" | "photo_urls">;
export const isSample = (note: { id?: string }) => Boolean(note.id?.startsWith("sample-"));

/** "Linked to: Shop the Sound". Opens the story in place where the page can, and goes to that part of the issue otherwise. */
export function NoteLink({ note, onRead }: { note: NoteFace; onRead?: ReadStory | undefined }) {
  const about = connectionOf(note);
  if (!about) return null;
  const story = about.story !== undefined && onRead ? stories.find(s => s.id === about.story) : undefined;
  return <p className="sn-linked"><span>Linked to:</span> {story
    ? <button type="button" className="sn-ref" onClick={() => onRead!(story)}>{about.label}</button>
    : <a className="sn-ref" href={about.href}>{about.label}</a>}</p>;
}

const Byline = ({ note, sample }: { note: NoteFace; sample?: boolean }) =>
  <p className="sn-by"><span>By {note.author_display_name.trim() || "…"}</span><i aria-hidden>/</i><span>{sample ? "Sample, written by us" : "Reader"}</span></p>;

/** Bookmarks the note itself, on this device. Nothing goes on the Want List. */
export function SaveNote({ note }: { note: StylingNoteView }) {
  const saved = useSavedNotes().some(n => n.id === note.id), [failed, setFailed] = useState(false);
  return <>
    <Button variant="snText" size="none" className="sn-save" aria-pressed={saved} aria-label={`Save note: ${note.title}`}
      onClick={() => setFailed(toggleSavedNote({ id: note.id, title: note.title, by: note.author_display_name }) === null)}><Bookmark aria-hidden />{saved ? "Saved" : "Save note"}</Button>
    {failed && <span className="sn-fail" role="alert">This browser couldn’t save it.</span>}
  </>;
}

/** A note on the page. `lead` is the one given the room: an editor's choice, or the first sample. */
export function StyleNoteCard({ note, lead = false, onOpen, onRead }: { note: StylingNoteView; lead?: boolean; onOpen: (note: StylingNoteView) => void; onRead?: ReadStory | undefined }) {
  const sample = isSample(note), song = songOfNote(note);
  const photo = note.photo_urls.findIndex(Boolean);
  const quoted = lead && !/[“”"]/.test(note.title);
  return <article className="sn-note" data-lead={lead} data-art={lead && (photo >= 0 || sample)}>
    <div className="sn-note-words">
      <p className="sn-kicker">{lead && <><span>{sample ? "Sample note" : "Featured note"}</span><i aria-hidden>/</i></>}<span className={lead ? "sn-quiet" : undefined}>{ANGLES[angleOf(note)].one}</span></p>
      <h3 className="sn-note-title" data-quoted={quoted}>{note.title}</h3>
      <p className="sn-excerpt">{excerptOf(note.styling_idea, lead ? 220 : 150)}</p>
      <Byline note={note} sample={sample} />
    </div>
    {photo >= 0 ? <img className="sn-photo" src={note.photo_urls[photo]} alt={note.photo_alts[photo] ?? ""} width={480} height={600} loading="lazy" />
      : lead && sample ? <SkirtSketch /> : null}
    <div className="sn-note-foot">
      <NoteLink note={note} onRead={onRead} />
      {lead && song && <p className="sn-heard"><Music2 aria-hidden /><em>{song.title} — {song.artist}</em></p>}
      <div className="sn-note-does">
        <Button variant="snPill" size="fit" aria-label={`Read note: ${note.title}`} onClick={() => onOpen(note)}>Read note <ArrowRight aria-hidden /></Button>
        {!sample && <SaveNote note={note} />}
      </div>
    </div>
  </article>;
}

/** The whole note. Used by the reading view and by the preview, which passes `heading` for its own place in the page. */
export function StyleNoteFull({ note, onRead, sample = false }: { note: NoteFace; onRead?: ReadStory | undefined; sample?: boolean }) {
  const song = songOfNote(note), who = note.author_display_name.trim() || "this reader";
  const photos = note.photo_urls.map((url, i) => ({ url, alt: note.photo_alts[i] ?? "" })).filter(p => p.url);
  return <article className="sn-full">
    <p className="sn-kicker"><span>{ANGLES[angleOf(note)].one}</span>{sample && <><i aria-hidden>/</i><span className="sn-quiet">Sample note</span></>}</p>
    <h3 className="sn-full-title">{note.title}</h3>
    <Byline note={note} sample={sample} />
    <div className="sn-full-words">{note.styling_idea.split(/\n+/).filter(p => p.trim()).map((p, i) => <p key={i}>{p}</p>)}{note.extra_notes && <p>{note.extra_notes}</p>}</div>
    {photos.length > 0 && <div className="sn-photos" data-count={photos.length}>{photos.map(p => <figure key={p.url}>
      <img className="sn-photo" src={p.url} alt={p.alt} width={480} height={600} />{captionOf(p.alt) && <figcaption aria-hidden>{p.alt}</figcaption>}
    </figure>)}</div>}
    {song && <div className="sn-song"><Music2 aria-hidden /><div><p className="sn-label">The song it brings to mind</p><p className="sn-song-name"><em>{song.title}</em> — {song.artist}</p>{note.song_reason && <p className="sn-song-why">{note.song_reason}</p>}<PlaySong song={song} /></div></div>}
    {note.tags.length > 0 && <p className="sn-tags">{note.tags.join(" · ")}</p>}
    <NoteLink note={note} onRead={onRead} />
    <p className="sn-opinion">{sample ? "A sample we wrote to show the format." : `This is how ${who} sees it: a personal opinion, not something we have reported or checked.`}</p>
  </article>;
}

/** Plays the song only when it is one of this issue's own records, which are on file with a source. Never on its own. */
function PlaySong({ song }: { song: { title: string; artist: string } }) {
  const player = usePlayerIfAny();
  const at = player ? player.queue.findIndex(t => spotifyUri(t.link) && sameSong({ title: t.title, artist: t.artist }, song)) : -1;
  if (!player || at < 0) return null;
  const on = player.playing && !player.era && player.index === at;
  return <Button variant="snText" size="none" className="sn-play" data-playing={on} onClick={() => player.play(at)}>{on ? <Pause aria-hidden /> : <Play aria-hidden />}{on ? "Pause" : "Play from this issue’s records"}</Button>;
}

/** Takes the things in a note to the Want List, each under its own name, and says what happened. */
export function NoteToWantList({ note }: { note: StylingNoteView }) {
  const [said, setSaid] = useState(""), song = songOfNote(note);
  const look = angleOf(note) === "styling-spin" || note.photo_urls.some(Boolean);
  if (!look && !song) return null;
  const from = `Style Note · ${note.title}`;
  const add = (what: string, item: Parameters<typeof addWish>[0]) => setSaid(addWish(item) ? `${what} added to your Want List.` : `${what} is on your Want List already, or this browser is out of room.`);
  return <div className="sn-want">
    {look && <Button variant="snText" size="none" onClick={() => add("The look", { kind: "piece", name: note.title, detail: `Style Note by ${note.author_display_name}`, link: "", note: note.styling_idea, from })}>Add the look to Want List</Button>}
    {song && <Button variant="snText" size="none" onClick={() => add("The song", { kind: "song", name: song.title, detail: song.artist, link: "", note: note.song_reason, from })}>Add the song to Want List</Button>}
    <p role="status">{said}</p>
  </div>;
}

/** Drawn by hand for the sample note: a long skirt and the small bag beside it. */
function SkirtSketch() {
  return <svg className="sn-sketch" viewBox="0 0 250 272" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M57 9c22 4 46 4 68 0l1 17c-23 4-47 4-70 0z" /><path d="M84 13h12M86 17h8" strokeWidth="1" />
    <path d="M56 26C47 96 27 168 8 246c9 9 20 1 29 10 10 8 21-2 32 6 11 7 20-1 31 3 11 3 21-5 31-2 11 2 18-8 31-7 8 0 12-5 16-9-19-78-41-152-52-221" />
    <path d="M69 28C64 98 50 176 37 254M83 29c-1 74-8 152-14 231M99 29c2 74 3 154 1 235M112 28c7 72 14 152 19 234M120 27c13 70 28 146 42 228" strokeWidth=".9" />
    <path d="M60 60c-5 30-10 56-17 84M91 80c0 34-2 62-4 92M106 74c2 38 5 66 8 98M118 66c7 34 13 60 21 90" strokeWidth=".6" opacity=".7" />
    <path d="M178 200c4-46 12-76 26-76s23 30 27 76" /><path d="M183 200c4-42 10-70 21-70s18 28 22 70" strokeWidth=".9" />
    <path d="M168 201c24-4 50-4 74 0 2 18 3 38 1 56-1 4-3 6-7 6-21 2-42 2-63 0-4 0-6-2-6-6-2-18-1-38 1-56z" /><path d="M168 204c1 14 4 24 12 27 16 5 34 5 50 0 8-3 11-13 12-27" />
    <path d="M198 226h15v15h-15z" /><path d="M203 233h5" strokeWidth="1" />
  </svg>;
}

/** The shape of the notes while they load. Its status line lives outside, in the section. */
export function StyleNoteSkeleton() {
  return <div className="sn-loading" aria-busy="true" aria-hidden="true" inert>
    {[0, 1, 2].map(i => <div key={i} className="sn-note" data-lead={i === 0}><span className="sn-bar" /><span className="sn-bar" data-title /><span className="sn-bar" /><span className="sn-bar" data-short /></div>)}
  </div>;
}

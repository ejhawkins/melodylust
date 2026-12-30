// Putting a song in playlists: tick any, then confirm. Nothing changes while the reader is still choosing, and nothing plays.
import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { SavedMark, SongArt, StudioSheet } from "@/components/StudioParts";
import { createStudioPlaylist, removeSaved, setInPlaylists, useStudio, type StudioPlaylist, type StudioTrack } from "@/lib/studio";

export const listNames = (names: readonly string[]) => new Intl.ListFormat("en", { type: "conjunction" }).format(names);
const CANT = "This browser wouldn’t keep that. Free some space or leave private browsing, then try again.";

export function PlaylistSheet({ track, opener, onClose, onAdded }: { track: StudioTrack; opener?: HTMLElement | null | undefined; onClose: () => void; onAdded: (lists: StudioPlaylist[]) => void }) {
  const { playlists } = useStudio();
  const [picked, setPicked] = useState<readonly string[]>([]);
  const [name, setName] = useState(""), [said, setSaid] = useState(""), [problem, setProblem] = useState("");
  const field = useId();
  const chosen = playlists.filter(p => picked.includes(p.id) && !p.trackIds.includes(track.id));
  const create = (e: FormEvent) => {
    e.preventDefault(); setSaid("");
    if (!name.trim()) { setProblem("Give the playlist a name first."); document.getElementById(field)?.focus(); return; }
    const made = createStudioPlaylist(name);
    if (!made) { setProblem(CANT); return; }
    setProblem(""); setName(""); setPicked(p => [...p, made.id]); setSaid(`Made “${made.name}” and ticked it. Press Add to selected to put the song in.`);
  };
  const add = () => { if (setInPlaylists(chosen.map(p => p.id), track.id, true)) onAdded(chosen); else setProblem(CANT); };
  return (
    <StudioSheet title="Add to playlist" note="Pick any playlists. The song stays in your collection either way." opener={opener} focusFirst=".ms-checks input:not(:disabled), .ms-field input" onClose={onClose}>
      <div className="ms-scroll">
        <div className="ms-chosen"><SongArt song={track} /><div><p className="ms-title">{track.title}</p><p className="ms-meta">{track.artist}</p></div></div>
        {playlists.length > 0 && <fieldset className="ms-checks">
          <legend className="ms-label">Your playlists</legend>
          {playlists.map(p => {
            const has = p.trackIds.includes(track.id);
            return <label key={p.id}><input type="checkbox" checked={has || picked.includes(p.id)} disabled={has} onChange={e => { const on = e.target.checked; setPicked(ids => (on ? [...ids, p.id] : ids.filter(i => i !== p.id))); }} /><span>{p.name}</span>{has && <SavedMark>Already in it</SavedMark>}</label>;
          })}
        </fieldset>}
        <form className="ms-field" onSubmit={create} noValidate>
          <label htmlFor={field}>New playlist name</label>
          <div><input id={field} value={name} maxLength={60} autoComplete="off" placeholder="e.g. Morning Vibes" aria-invalid={problem !== ""} aria-describedby={problem ? `${field}-p` : undefined} onChange={e => { setName(e.target.value); setProblem(""); }} />
            <Button type="submit" variant="msLine" size="field">Create playlist</Button></div>
        </form>
        <p className="ms-problem" id={`${field}-p`} role="alert">{problem}</p>
        <p className="ms-hint" role="status">{said}</p>
      </div>
      <footer className="ms-sheet-foot">
        <Button variant="msSolid" size="field" disabled={chosen.length === 0} onClick={add}>Add to selected</Button>
        <Button variant="msLine" size="field" onClick={onClose}>Not now</Button>
      </footer>
    </StudioSheet>
  );
}

/** Asked only when the song is also in a playlist, so it never leaves one without the reader saying so. */
export function RemoveSheet({ track, lists, opener, onClose, onRemoved, remove = removeSaved }: { remove?: typeof removeSaved | undefined; track: StudioTrack; lists: readonly StudioPlaylist[]; opener?: HTMLElement | null | undefined; onClose: () => void; onRemoved: (undo: () => boolean, alsoLists: boolean) => void }) {
  const [also, setAlso] = useState(false), [problem, setProblem] = useState("");
  const many = lists.length > 1;
  return (
    <StudioSheet title="Remove from saved songs?" note={`“${track.title}” is also in ${listNames(lists.map(p => p.name))}. It stays there unless you tick the box.`} opener={opener} focusFirst="[data-keep]" onClose={onClose}>
      <div className="ms-checks"><label><input type="checkbox" checked={also} onChange={e => setAlso(e.target.checked)} /><span>Take it out of {many ? `those ${lists.length} playlists` : "that playlist"} too</span></label></div>
      <p className="ms-problem" role="alert">{problem}</p>
      <footer className="ms-sheet-foot">
        <Button variant="msSolid" size="field" data-keep onClick={onClose}>Keep it</Button>
        <Button variant="msLine" size="field" onClick={() => { const undo = remove(track.id, also); if (undo) onRemoved(undo, also); else setProblem(CANT); }}>Remove</Button>
      </footer>
    </StudioSheet>
  );
}

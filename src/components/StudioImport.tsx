// Bringing in a whole list: an album or playlist link can be opened to read its songs, and the names themselves are pasted.
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { SpotifyFrame } from "@/components/SpotifyFrame";
import { createStudioPlaylist, importTracks, matchCatalog, parseMusicLink, parseSongList, useStudio, type NewTrack } from "@/lib/studio";

const embedOf = (link: string) => {
  const at = parseMusicLink(link.trim());
  if (!at) return null;
  if (at.source === "spotify") return `https://open.spotify.com/embed/${at.kind}/${at.id}?utm_source=generator&theme=0`;
  return at.kind === "playlist" ? `https://www.youtube.com/embed/videoseries?list=${at.id}` : `https://www.youtube.com/embed/${at.id}`;
};
const songs = (n: number) => (n === 1 ? "1 song" : `${n} songs`);

export function StudioImport({ link: first, onDone }: { link: string; onDone: (text: string, playlistId: string | null) => void }) {
  const studio = useStudio(), id = useId();
  const [link, setLink] = useState(first), [embed, setEmbed] = useState<string | null>(() => embedOf(first));
  const [text, setText] = useState(""), [rows, setRows] = useState<(NewTrack & { keep: boolean })[]>([]);
  const [target, setTarget] = useState("none"), [problem, setProblem] = useState<{ at: "link" | "list"; text: string } | null>(null);
  const kept = rows.filter(r => r.keep);
  const review = () => {
    const parsed = matchCatalog(parseSongList(text), studio.tracks);
    if (!parsed.length) { setProblem({ at: "list", text: "No songs found. Put one on each line, like Frank Ocean - Ivy." }); return; }
    setProblem(null); setRows(parsed.map(r => ({ ...r, keep: true })));
  };
  const confirm = () => {
    const list = target === "new" ? createStudioPlaylist(`Imported ${new Date().toLocaleDateString()}`) : null;
    const into = target === "none" ? null : target === "new" ? list?.id ?? null : target;
    const done = target === "new" && !list ? null : importTracks(into, kept.map(({ keep: _keep, ...r }) => r));
    if (!done) { setProblem({ at: "list", text: "Couldn’t save these. This browser isn’t keeping anything right now. Your list is still here." }); return; }
    onDone(`${songs(done.added)} saved${done.already ? `, ${done.already} already in your songs` : ""}`, into);
  };
  return <>
    <form className="ms-field" noValidate onSubmit={e => { e.preventDefault(); const next = embedOf(link); setEmbed(next); setProblem(next ? null : { at: "link", text: "That doesn’t look like a Spotify or YouTube link." }); }}>
      <label htmlFor={`${id}-l`}>Album or playlist link <small>(optional)</small></label>
      <div><input id={`${id}-l`} type="url" inputMode="url" autoComplete="off" autoCapitalize="none" spellCheck={false} value={link} placeholder="https://open.spotify.com/playlist/…" aria-invalid={problem?.at === "link"} onChange={e => setLink(e.target.value)} /><Button type="submit" variant="msLine" size="field">Open it</Button></div>
      <p className="ms-hint">This shows the list so you can read it. We can’t copy the songs out of it, so paste their names below.</p>
      {problem?.at === "link" && <p className="ms-problem" role="alert">{problem.text}</p>}
    </form>
    {embed && <SpotifyFrame title="The album or playlist you opened" src={embed} width="100%" height={352} loading="lazy" allow="clipboard-write; encrypted-media; fullscreen; picture-in-picture" className="ms-preview" />}
    <div className="ms-field">
      <label htmlFor={`${id}-s`}>Song names</label>
      <textarea id={`${id}-s`} rows={5} value={text} placeholder={"Frank Ocean - Ivy\nSZA - Kill Bill"} aria-describedby={`${id}-sh`} aria-invalid={problem?.at === "list"} onChange={e => { setText(e.target.value); setProblem(null); }} />
      <p className="ms-hint" id={`${id}-sh`}>One per line, artist first. A spreadsheet, SongShift or M3U list works too.</p>
      {problem?.at === "list" && <p className="ms-problem" role="alert">{problem.text}</p>}
      <Button variant="msLine" size="field" onClick={review}>Check the list</Button>
    </div>
    {rows.length > 0 && <>
      <fieldset className="ms-checks"><legend className="ms-label">{kept.length} of {songs(rows.length)} picked</legend>
        {rows.map((r, i) => <label key={i}><input type="checkbox" checked={r.keep} onChange={e => { const keep = e.target.checked; setRows(rs => rs.map((x, j) => (j === i ? { ...x, keep } : x))); }} /><span>{r.title} <small>{r.artist}</small></span></label>)}
      </fieldset>
      <div className="ms-field"><label htmlFor={`${id}-t`}>Also put them in</label>
        <select id={`${id}-t`} value={target} onChange={e => setTarget(e.target.value)}><option value="none">No playlist, just save them</option><option value="new">A new playlist</option>{studio.playlists.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
      </div>
      <Button variant="msSolid" size="field" disabled={!kept.length} onClick={confirm}>Save {songs(kept.length)}</Button>
    </>}
  </>;
}

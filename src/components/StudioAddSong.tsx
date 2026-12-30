// Add a song: search for one, paste a Spotify link, or type it in. Saving is one press and never asks for a playlist, and
// nothing here plays until Play preview is pressed.
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, Check, Play, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SpotifyFrame } from "@/components/SpotifyFrame";
import { AppleLink, NoticeLine, SongArt, StudioSheet, type Notice } from "@/components/StudioParts";
import { StudioImport } from "@/components/StudioImport";
import { searchSongs } from "@/lib/song-search.functions";
import { getSpotifyArtist } from "@/lib/spotify-track.functions";
import { CATALOG, lookUpTrack, NO_ARTIST, parseMusicLink, playable, removeSaved, sameSong, savedCopy, saveSong, searchTracks, useStudio, type NewTrack } from "@/lib/studio";

type Mode = "search" | "link" | "type" | "import";
type Found = { state: "idle" } | { state: "looking" } | { state: "found"; songs: NewTrack[]; more: "yes" | "down" } | { state: "none" };
type Linked = { state: "idle" } | { state: "looking" } | { state: "found"; song: NewTrack } | { state: "problem"; text: string; retry?: boolean; whole?: boolean };

const keyOf = (s: NewTrack) => s.spotify ?? s.apple ?? `${s.title}|${s.artist}`;
const artistOf = async (id: string) => (await getSpotifyArtist({ data: { id } })).artist;

export function AddSongSheet({ start = "", opener, notice, setNotice, onClose, onView, onPlaylist, onImported, onPreview }: {
  /** Words, or a link, the reader already typed: looked up as the sheet opens. */
  start?: string;
  /** A preview is opening, so the page can hush its own player first. */
  onPreview?: (() => void) | undefined;
  opener?: HTMLElement | null | undefined;
  /** The page's own message line, shown in the sheet while it is open. */
  notice: Notice | null;
  setNotice: (notice: Notice | null) => void;
  onClose: () => void;
  /** Closes the sheet on this song in Saved songs. */
  onView: (id: string) => void;
  onPlaylist: (id: string, from: HTMLElement | null) => void;
  onImported: (text: string, playlistId: string | null) => void;
}) {
  const studio = useStudio(), id = useId();
  const [mode, setMode] = useState<Mode>(() => (parseMusicLink(start) ? "link" : "search"));
  const [preview, setPreview] = useState<string | null>(null);
  const [mine, setMine] = useState<ReadonlySet<string>>(new Set()); // saved while this sheet has been open
  const [query, setQuery] = useState(() => (parseMusicLink(start) ? "" : start)), [found, setFound] = useState<Found>({ state: "idle" });
  const [link, setLink] = useState(() => (parseMusicLink(start) ? start : "")), [linked, setLinked] = useState<Linked>({ state: "idle" });
  const [title, setTitle] = useState(""), [artist, setArtist] = useState(""), [typedProblem, setTypedProblem] = useState("");
  const asked = useRef(0); // only the newest lookup may answer
  useEffect(() => () => { asked.current = -1; }, []);

  const go = (next: Mode) => { setMode(next); setNotice(null); setPreview(null); };
  const save = (song: NewTrack): boolean => {
    const result = saveSong(song);
    if (result.status === "failed") {
      setNotice({ tone: "problem", text: `Couldn’t save “${song.title}”. This browser isn’t keeping anything right now.`, actions: [{ label: "Try again", onClick: () => save(song) }] });
      return false;
    }
    const at = result.id;
    if (result.status === "already") { setNotice({ tone: "note", text: "Already in your songs", actions: [{ label: "View song", onClick: () => onView(at) }] }); return true; }
    setMine(m => new Set(m).add(at));
    setNotice({ tone: "done", text: "Saved to your songs", actions: [
      { label: "Undo", onClick: () => { if (removeSaved(at)) setNotice({ tone: "note", text: `“${song.title}” is no longer saved` }); } },
      { label: "Add to playlist", onClick: () => onPlaylist(at, document.activeElement as HTMLElement | null) },
    ] });
    return true;
  };

  const search = async (e?: FormEvent) => {
    e?.preventDefault();
    const words = query.trim();
    if (!words) { document.getElementById(`${id}-q`)?.focus(); return; }
    const turn = ++asked.current;
    setPreview(null); setNotice(null); setFound({ state: "looking" });
    const ours = searchTracks(studio.tracks, words);
    const apple = await searchSongs({ data: { query: words } }).catch(() => ({ status: "unavailable" as const }));
    if (asked.current !== turn) return;
    const songs = [...ours, ...(apple.status === "ok" ? apple.songs.filter(s => !ours.some(o => sameSong(o, s))) : [])];
    setFound(songs.length || apple.status !== "ok" ? { state: "found", songs, more: apple.status === "ok" ? "yes" : "down" } : { state: "none" });
  };

  const readLink = async (e?: FormEvent) => {
    e?.preventDefault();
    const text = link.trim(), turn = ++asked.current, at = parseMusicLink(text);
    setPreview(null); setNotice(null);
    const problem = (p: Omit<Extract<Linked, { state: "problem" }>, "state">) => { setLinked({ state: "problem", ...p }); document.getElementById(`${id}-l`)?.focus(); };
    if (!text) return problem({ text: "Paste a Spotify track link first." });
    if (at && (at.kind === "album" || at.kind === "playlist")) return problem({ text: `That link opens ${at.kind === "album" ? "an album" : "a playlist"}, not one song. Paste a link to a single song, or bring in the list instead.`, whole: true });
    if (!at || at.source !== "spotify" || at.id.length !== 22) return problem({ text: "That isn’t a Spotify track link. It should look like open.spotify.com/track/…" });
    const known = studio.tracks.find(t => t.spotify === at.id) ?? CATALOG.find(t => t.spotify === at.id);
    if (known) { setLinked({ state: "found", song: known }); return; }
    setLinked({ state: "looking" });
    const reply = await lookUpTrack(at.id, artistOf);
    if (asked.current !== turn) return;
    if (reply.status === "found") setLinked({ state: "found", song: reply.song });
    else setLinked({ state: "problem", ...(reply.status === "missing" ? { text: "Could not find this song. Spotify has no track at that link." } : { text: "Spotify isn’t answering right now. Your link is still here.", retry: true }) });
  };
  useEffect(() => {
    if (start) void (mode === "link" ? readLink() : search());
    // Only what was typed before the sheet opened.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const paste = async () => {
    const field = document.getElementById(`${id}-l`);
    try { const text = await navigator.clipboard.readText(); setLink(text.trim()); setLinked({ state: "idle" }); field?.focus(); }
    catch { setNotice({ tone: "note", text: "This browser won’t let the page read your clipboard. Press and hold in the box, then choose Paste." }); field?.focus(); }
  };

  const typeIn = (e: FormEvent) => {
    e.preventDefault();
    const missing = !title.trim() ? "t" : !artist.trim() ? "a" : null;
    if (missing) { setTypedProblem(missing === "t" ? "Add the song’s title." : "Add the artist’s name."); document.getElementById(`${id}-${missing}`)?.focus(); return; }
    if (save({ title: title.trim(), artist: artist.trim() })) { setTitle(""); setArtist(""); }
  };

  const row = (song: NewTrack) => {
    const key = keyOf(song), kept = savedCopy(studio, song), fresh = kept && mine.has(kept.id);
    const by = song.artist === NO_ARTIST ? "" : ` by ${song.artist}`;
    return (
      <li key={key} className="ms-result">
        <SongArt song={song} />
        <div className="ms-result-text">
          <p className="ms-title">{song.title}</p>
          <p className="ms-meta">{song.artist}{song.album && <> · {song.album}</>}</p>
          {!playable(song) && <p className="ms-meta">No preview, but you can still save it. <AppleLink song={song} /></p>}
        </div>
        <div className="ms-result-acts">
          {playable(song) && <Button variant="msLine" size="cta" aria-expanded={preview === key} aria-label={preview === key ? `Close the preview of ${song.title}` : `Play preview of ${song.title}${by}`} onClick={() => { if (preview !== key) onPreview?.(); setPreview(preview === key ? null : key); }}>{preview === key ? <><X aria-hidden />Close preview</> : <><Play aria-hidden />Play preview</>}</Button>}
          {kept && !fresh
            ? <p className="ms-kept"><span>Already in your songs</span><Button variant="msText" size="none" aria-label={`View ${song.title} in your songs`} onClick={() => onView(kept.id)}>View song</Button></p>
            : <Button variant="msSolid" size="cta" aria-disabled={fresh || undefined} data-saved={fresh || undefined} aria-label={fresh ? `${song.title} is saved` : `Save ${song.title}${by}`} onClick={() => { if (!fresh) save(song); }}>{fresh ? <><span className="ms-tick" aria-hidden><Check /></span>Saved</> : "Save song"}</Button>}
        </div>
        {preview === key && song.spotify && <SpotifyFrame className="ms-preview" title={`${song.title}${by} on Spotify`} src={`https://open.spotify.com/embed/track/${song.spotify}?utm_source=generator&theme=0`} width="100%" height={80} allow="clipboard-write; encrypted-media; fullscreen; picture-in-picture" />}
      </li>
    );
  };
  const looking = (text: string) => <p className="ms-looking"><span className="ms-spin" aria-hidden />{text}</p>;
  const orElse = (retry?: () => void) => <p className="ms-or">{retry && <Button variant="msText" size="none" onClick={retry}>Try again</Button>}<Button variant="msText" size="none" onClick={() => { if (!title) setTitle(mode === "search" ? query.trim() : ""); go("type"); }}>Add title and artist manually</Button></p>;
  const ideas = CATALOG.filter(t => !savedCopy(studio, t) || mine.has(savedCopy(studio, t)!.id));

  return (
    <StudioSheet title={mode === "import" ? "Bring in a list" : mode === "type" ? "Type it in" : "Add a song"} note={mode === "import" ? "Every song you keep is saved to your songs." : "Saving never starts the music."} opener={opener} focusFirst=".ms-field input" onClose={onClose}>
      {mode === "search" || mode === "link"
        ? <div className="ms-tabs" role="group" aria-label="How to add a song">{([["search", "Search songs"], ["link", "Paste link"]] as const).map(([m, label]) => <Button key={m} variant="msTab" size="cta" aria-pressed={mode === m} onClick={() => go(m)}>{label}</Button>)}</div>
        : <Button variant="msText" size="none" className="ms-back" onClick={() => go("search")}><ArrowLeft aria-hidden />Back to search</Button>}
      <NoticeLine notice={notice} onClose={() => setNotice(null)} />
      <div className="ms-scroll">
        {mode === "search" && <>
          <form className="ms-field" role="search" onSubmit={search}>
            <label htmlFor={`${id}-q`}>Song or artist</label>
            <div><input id={`${id}-q`} type="search" enterKeyHint="search" autoComplete="off" autoCorrect="off" spellCheck={false} maxLength={120} value={query} aria-describedby={`${id}-qh`} onChange={e => setQuery(e.target.value)} /><Button type="submit" variant="msSolid" size="field" disabled={found.state === "looking"}><Search aria-hidden />Search</Button></div>
            <p className="ms-hint" id={`${id}-qh`}>Looks through Melodylust’s songs and Apple Music’s US store.</p>
          </form>
          <div role="status">
            {found.state === "looking" && looking("Finding songs.")}
            {found.state === "found" && found.songs.length > 0 && <p className="ms-label">{found.songs.length === 1 ? "1 song found" : `${found.songs.length} songs found`}</p>}
            {found.state === "found" && found.more === "down" && <p className="ms-problem">Apple Music isn’t answering right now{found.songs.length ? ", so these are only from Melodylust" : ", and Melodylust doesn’t have this one"}.</p>}
            {found.state === "none" && <p className="ms-problem">Could not find this song.</p>}
          </div>
          {(found.state === "none" || (found.state === "found" && found.more === "down")) && orElse(() => void search())}
          {found.state === "found" && <ul className="ms-results">{found.songs.map(row)}</ul>}
          {found.state === "found" && found.more === "yes" && <>{<p className="ms-hint">Not the one?</p>}{orElse()}</>}
          {found.state === "idle" && ideas.length > 0 && <section aria-labelledby={`${id}-i`}>
            <h3 className="ms-label" id={`${id}-i`}>Melodylust suggests</h3>
            <p className="ms-hint">Our picks, not saved until you save them.</p>
            <ul className="ms-results">{ideas.map(row)}</ul>
          </section>}
        </>}

        {mode === "link" && <>
          <form className="ms-field" onSubmit={readLink} noValidate>
            <label htmlFor={`${id}-l`}>Spotify track link</label>
            <div><input id={`${id}-l`} type="url" inputMode="url" enterKeyHint="go" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={link} placeholder="https://open.spotify.com/track/…" aria-invalid={linked.state === "problem"} aria-describedby={linked.state === "problem" ? `${id}-lp` : undefined} onChange={e => { setLink(e.target.value); asked.current++; setLinked({ state: "idle" }); }} />
              {link ? <Button type="submit" variant="msSolid" size="field" disabled={linked.state === "looking"}>Find song</Button> : <Button type="button" variant="msLine" size="field" onClick={() => void paste()}>Paste</Button>}</div>
          </form>
          <div role="status">{linked.state === "looking" && looking("Finding song details.")}{linked.state === "found" && <p className="ms-label">Is this the one?</p>}</div>
          {linked.state === "problem" && <>
            <p className="ms-problem" id={`${id}-lp`} role="alert">{linked.text}</p>
            {linked.whole ? <p className="ms-or"><Button variant="msText" size="none" onClick={() => go("import")}>Bring in a list</Button></p> : orElse(linked.retry ? () => void readLink() : undefined)}
          </>}
          {linked.state === "found" && <ul className="ms-results">{row(linked.song)}</ul>}
          {linked.state === "idle" && !link && <p className="ms-hint">In Spotify, open a song’s menu, then Share, then Copy link.</p>}
        </>}

        {mode === "type" && <form className="ms-type" onSubmit={typeIn} noValidate>
          <div className="ms-field"><label htmlFor={`${id}-t`}>Song title</label><div><input id={`${id}-t`} value={title} maxLength={160} autoComplete="off" aria-invalid={typedProblem !== "" && !title.trim()} aria-describedby={`${id}-tp`} onChange={e => { setTitle(e.target.value); setTypedProblem(""); }} /></div></div>
          <div className="ms-field"><label htmlFor={`${id}-a`}>Artist</label><div><input id={`${id}-a`} value={artist} maxLength={160} autoComplete="off" aria-invalid={typedProblem !== "" && Boolean(title.trim()) && !artist.trim()} aria-describedby={`${id}-tp`} onChange={e => { setArtist(e.target.value); setTypedProblem(""); }} /></div></div>
          <p className="ms-problem" id={`${id}-tp`} role="alert">{typedProblem}</p>
          <Button type="submit" variant="msSolid" size="field">Save song</Button>
          <p className="ms-hint">We’ll look for its cover afterwards. A song you type in has no preview.</p>
        </form>}

        {mode === "import" && <StudioImport link={link} onDone={onImported} />}
      </div>
      {(mode === "search" || (mode === "link" && !(linked.state === "problem" && linked.whole))) && <footer className="ms-sheet-foot ms-sheet-foot-line"><Button variant="msText" size="none" onClick={() => go("import")}>Have a whole list? Bring it in</Button></footer>}
    </StudioSheet>
  );
}

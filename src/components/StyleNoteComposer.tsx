// Write a Style Note: words first, then a preview of exactly what would be public, then off to review. Nobody has to sign in
// to write; signing in is asked for at the point of sending, and the words are kept for this tab in the meantime.
import { useEffect, useId, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, Check, ChevronDown, LoaderCircle, X } from "lucide-react";
import { AuthDialog } from "@/components/AuthDialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { homeQueue, ISSUE_NUMBER } from "@/lib/editorial-home";
import { ANGLE_IDS, ANGLES, angleOf, captionOf, connectionOf, CONNECTIONS, currentConnections, keepDraft, NOTE_LIMITS as L, noteErrors, photoAlt, readDraft, type NoteDraft, type NoteField, type StyleNoteWords } from "@/lib/style-notes";
import { saveStylingNote, type StylingNoteView } from "@/lib/styling-notes.functions";
import { StyleNoteFull } from "./StyleNoteParts";

const BLANK: NoteDraft = { angle: "personal-take", title: "", view: "", connection: `issue-${ISSUE_NUMBER}`, songTitle: "", songArtist: "", songReason: "" };
/** A photo in the form: one already stored with the note, or one just chosen. */
type Photo = { key: string; url: string; caption: string; path?: string; file?: File };
type Stage = "write" | "preview" | "sent";
const issueSongs = homeQueue();
const FIELD_ORDER: NoteField[] = ["angle", "title", "view", "connection", "songTitle", "songArtist", "songReason"];

export function StyleNoteComposer({ open, onOpenChange, onClosed, editing, signedIn, publicName, onSignedIn, onSent, onMyNotes }: {
  open: boolean; onOpenChange: (open: boolean) => void; onClosed: (event: Event) => void;
  /** The reader's own note being changed, or null for a new one. */
  editing: StylingNoteView | null;
  signedIn: boolean; publicName: string; onSignedIn: () => Promise<void>; onSent: () => Promise<void>; onMyNotes: () => void;
}) {
  const save = useServerFn(saveStylingNote), id = useId();
  const [stage, setStage] = useState<Stage>("write");
  const [words, setWords] = useState<NoteDraft>(BLANK);
  const [name, setName] = useState<string | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [errors, setErrors] = useState<Partial<Record<NoteField, string>>>({});
  const [songOpen, setSongOpen] = useState(false), [photosOpen, setPhotosOpen] = useState(false);
  const [resumed, setResumed] = useState(false);
  const [problem, setProblem] = useState(""), [photoProblem, setPhotoProblem] = useState("");
  const [busy, setBusy] = useState(false), [authOpen, setAuthOpen] = useState(false);
  const form = useRef<HTMLFormElement>(null), top = useRef<HTMLHeadingElement>(null), loaded = useRef<string | null>(null), urls = useRef<string[]>([]);

  const dropUrls = () => { urls.current.forEach(url => URL.revokeObjectURL(url)); urls.current = []; };
  useEffect(() => dropUrls, []);
  const start = (draft: NoteDraft, kept: Photo[]) => {
    dropUrls(); setWords(draft); setPhotos(kept); setErrors({}); setProblem(""); setPhotoProblem(""); setStage("write"); setName(null);
    setSongOpen(Boolean(draft.songTitle || draft.songArtist)); setPhotosOpen(kept.length > 0);
  };
  // Each opening starts from the right note. Reopening the same one, unsent, finds it as it was left, photos included.
  useEffect(() => {
    if (!open) return;
    const which = editing?.id ?? "new";
    if (loaded.current === which) return;
    loaded.current = which;
    if (editing) {
      setResumed(false);
      start({ angle: angleOf(editing), title: editing.title, view: editing.styling_idea, connection: connectionOf(editing) ? editing.topic : `issue-${ISSUE_NUMBER}`, songTitle: editing.song_track, songArtist: editing.song_artist, songReason: editing.song_reason },
        editing.photo_paths.map((path, i) => ({ key: path, path, url: editing.photo_urls[i] ?? "", caption: captionOf(editing.photo_alts[i]) })));
    } else {
      const draft = readDraft();
      setResumed(Boolean(draft));
      start({ ...BLANK, ...draft }, []);
    }
  }, [open, editing]);

  const set = (patch: Partial<NoteDraft>) => {
    const next = { ...words, ...patch };
    setWords(next);
    setErrors(was => { const left = { ...was }; for (const key of Object.keys(patch)) delete left[key as NoteField]; return left; });
    if (!editing) keepDraft(next);
  };
  /** A new step starts at its own heading, so keyboard and screen reader users land where the page changed. */
  const go = (next: Stage) => { setStage(next); requestAnimationFrame(() => { top.current?.focus(); top.current?.closest(".sn-dialog")?.scrollTo?.({ top: 0 }); }); };
  const preview = (event: React.FormEvent) => {
    event.preventDefault();
    const found = noteErrors(words as StyleNoteWords);
    setErrors(found);
    const first = FIELD_ORDER.find(field => found[field]);
    if (!first) { setProblem(""); go("preview"); return; }
    if (first.startsWith("song")) setSongOpen(true);
    requestAnimationFrame(() => form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus());
  };

  const choosePhotos = (event: React.ChangeEvent<HTMLInputElement>) => {
    const chosen = Array.from(event.target.files ?? []);
    event.target.value = ""; // so the same photo can be chosen again after it's removed
    const fine = chosen.filter(file => /^image\/(jpeg|png|webp)$/.test(file.type) && file.size <= L.photoBytes);
    const room = fine.slice(0, L.photos - photos.length);
    setPhotoProblem(fine.length < chosen.length ? "Photos need to be JPEG, PNG or WebP, up to 8 MB each. The others were left out." : room.length < fine.length ? `A note holds up to ${L.photos} photos. The others were left out.` : "");
    setPhotos([...photos, ...room.map(file => { const url = URL.createObjectURL(file); urls.current.push(url); return { key: url, url, file, caption: "" }; })]);
  };

  const shownName = name ?? editing?.author_display_name ?? publicName;
  const alts = photos.map((photo, i) => photoAlt(photo.caption, words.title, i + 1));
  const submit = async () => {
    setProblem("");
    if (!shownName.trim()) { setProblem("Add the name to publish under."); document.getElementById(`${id}-name`)?.focus(); return; }
    if (!signedIn) { setAuthOpen(true); return; }
    setBusy(true);
    const uploaded: string[] = [];
    try {
      const userId = (await supabase.auth.getUser()).data.user?.id;
      if (!userId) throw new Error("Please sign in again. Your note is still here.");
      const paths: string[] = [];
      for (const photo of photos) {
        if (!photo.file) { paths.push(photo.path!); continue; }
        const ext = photo.file.type === "image/png" ? "png" : photo.file.type === "image/webp" ? "webp" : "jpg", path = `${userId}/${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage.from("styling-notes").upload(path, photo.file, { contentType: photo.file.type, upsert: false });
        if (error) throw new Error("A photo could not be uploaded. Your note and photos are still here: try again, or send it without the photo.");
        uploaded.push(path); paths.push(path);
      }
      await save({ data: { ...words, ...(editing ? { id: editing.id, tags: editing.tags } : {}), displayName: shownName, photoPaths: paths, photoAlts: alts } });
      const dropped = editing?.photo_paths.filter(path => !paths.includes(path)) ?? [];
      if (dropped.length) await supabase.storage.from("styling-notes").remove(dropped).catch(() => null);
      if (!editing) keepDraft(null);
      loaded.current = null;
      go("sent");
      void onSent().catch(() => {});
    } catch (error) {
      if (uploaded.length) await supabase.storage.from("styling-notes").remove(uploaded).catch(() => null);
      const said = error instanceof Error ? error.message : "";
      setProblem(/still here/.test(said) ? said : "Your note could not be sent, so it isn’t in review. Everything you wrote is still here: try again in a moment.");
    } finally { setBusy(false); }
  };

  const field = (key: NoteField) => ({ name: key, id: `${id}-${key}`, "aria-invalid": errors[key] ? true as const : undefined, "aria-describedby": errors[key] ? `${id}-${key}-error` : undefined });
  const error = (key: NoteField) => errors[key] && <p className="sn-error" id={`${id}-${key}-error`}>{errors[key]}</p>;
  const issueSong = issueSongs.findIndex(t => t.title === words.songTitle && t.artist === words.songArtist);
  const angle = ANGLE_IDS.find(a => a === words.angle) ?? "personal-take";
  // A note about an earlier issue keeps its place in the list while it's being edited.
  const connections = currentConnections.some(([key]) => key === words.connection) || !CONNECTIONS[words.connection] ? currentConnections : [[words.connection, CONNECTIONS[words.connection]!] as const, ...currentConnections];

  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="sn-dialog sn-compose" onCloseAutoFocus={onClosed} onOpenAutoFocus={event => { event.preventDefault(); top.current?.focus(); }}>
    <header className="sn-dialog-head">
      <DialogTitle ref={top} tabIndex={-1} className="sn-dialog-title">{stage === "preview" ? "Preview" : stage === "sent" ? "In review" : editing ? "Edit your Style Note" : "Write a Style Note"}</DialogTitle>
      <Button variant="snText" size="round" aria-label="Close" onClick={() => onOpenChange(false)}><X aria-hidden /></Button>
    </header>

    {stage === "write" && <>
      <DialogDescription className="sn-dialog-deck">What did this issue make you see differently?</DialogDescription>
      <p className="sn-kicker"><span>Current issue</span><i aria-hidden>/</i><span className="sn-quiet">Issue {ISSUE_NUMBER}</span></p>
      {editing?.status === "rejected" && editing.rejection_reason && <p className="sn-word">The editor asked: {editing.rejection_reason}</p>}
      {editing?.status === "approved" && <p className="sn-word">This note is published. Sending changes takes it off the page until they are reviewed.</p>}
      {resumed && <p className="sn-word">Here are the words you hadn’t sent. <Button variant="snText" size="none" className="underline" onClick={() => { keepDraft(null); setResumed(false); start(BLANK, []); }}>Start again</Button></p>}
      <form ref={form} className="sn-form" onSubmit={preview} noValidate>
        <fieldset className="sn-angles"><legend>My angle</legend><div>
          {ANGLE_IDS.map(a => <label key={a}><input type="radio" name="angle" value={a} checked={angle === a} onChange={() => set({ angle: a })} /><span>{ANGLES[a].one}</span></label>)}
        </div></fieldset>
        <div className="sn-field"><label htmlFor={`${id}-title`}>Note title</label>
          <input {...field("title")} required maxLength={L.titleMax} placeholder="Give your note a title…" value={words.title} onChange={e => set({ title: e.target.value })} />{error("title")}</div>
        <div className="sn-field"><label htmlFor={`${id}-view`}>Your point of view</label>
          <p className="sn-hint" id={`${id}-hint`}>{ANGLES[angle].prompt}</p>
          <textarea {...field("view")} aria-describedby={`${id}-hint${errors.view ? ` ${id}-view-error` : ""}`} required rows={6} maxLength={L.viewMax} placeholder="I never thought about it like this before…" value={words.view} onChange={e => set({ view: e.target.value })} />{error("view")}</div>
        <div className="sn-field"><label htmlFor={`${id}-connection`}>Connect to this issue</label>
          <span className="sn-select"><select {...field("connection")} value={words.connection} onChange={e => set({ connection: e.target.value })}>{connections.map(([key, c]) => <option key={key} value={key}>{c.label}</option>)}</select><ChevronDown aria-hidden /></span>{error("connection")}</div>

        <details className="sn-more" open={songOpen} onToggle={e => setSongOpen(e.currentTarget.open)}>
          <summary>{words.songTitle ? `Song: ${words.songTitle}` : "Add a song (optional)"}<ChevronDown aria-hidden /></summary>
          <div className="sn-more-in">
            <div className="sn-field"><label htmlFor={`${id}-pick`}>From this issue</label>
              <span className="sn-select"><select id={`${id}-pick`} value={issueSong} onChange={e => { const t = issueSongs[Number(e.target.value)]; set({ songTitle: t?.title ?? "", songArtist: t?.artist ?? "" }); }}>
                <option value={-1}>Another song</option>{issueSongs.map((t, i) => <option key={t.link} value={i}>{t.title} — {t.artist}</option>)}</select><ChevronDown aria-hidden /></span></div>
            <div className="sn-pair">
              <div className="sn-field"><label htmlFor={`${id}-songTitle`}>Song title</label><input {...field("songTitle")} maxLength={L.songMax} value={words.songTitle} onChange={e => set({ songTitle: e.target.value })} />{error("songTitle")}</div>
              <div className="sn-field"><label htmlFor={`${id}-songArtist`}>Artist</label><input {...field("songArtist")} maxLength={L.artistMax} value={words.songArtist} onChange={e => set({ songArtist: e.target.value })} />{error("songArtist")}</div>
            </div>
            <div className="sn-field"><label htmlFor={`${id}-songReason`}>Why this song? (optional)</label><textarea {...field("songReason")} rows={2} maxLength={L.whyMax} value={words.songReason} onChange={e => set({ songReason: e.target.value })} />{error("songReason")}</div>
            {(words.songTitle || words.songArtist || words.songReason) && <Button variant="snText" size="none" onClick={() => set({ songTitle: "", songArtist: "", songReason: "" })}>Clear the song</Button>}
          </div>
        </details>

        <details className="sn-more" open={photosOpen} onToggle={e => setPhotosOpen(e.currentTarget.open)}>
          <summary>{photos.length ? `Photos (${photos.length})` : "Add a photo (optional)"}<ChevronDown aria-hidden /></summary>
          <div className="sn-more-in">
            {photos.map((photo, i) => <div key={photo.key} className="sn-shot">
              {photo.url ? <img src={photo.url} alt="" width={88} height={110} /> : <span className="sn-shot-none">Photo {i + 1}</span>}
              <div className="sn-field"><label htmlFor={`${id}-photo-${i}`}>Caption for photo {i + 1} (optional)</label>
                <input id={`${id}-photo-${i}`} maxLength={240} value={photo.caption} onChange={e => setPhotos(photos.map(p => p === photo ? { ...p, caption: e.target.value } : p))} />
                <Button variant="snText" size="none" aria-label={`Remove photo ${i + 1}`} onClick={() => setPhotos(photos.filter(p => p !== photo))}>Remove</Button></div>
            </div>)}
            {photos.length < L.photos && <label className="sn-choose">{photos.length ? "Choose another photo" : "Choose photos"}<input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={choosePhotos} /></label>}
            <p className="sn-hint" role="status">{photoProblem || `Up to ${L.photos}, 8 MB each. Only share photos that are yours to share.`}</p>
          </div>
        </details>
        <div className="sn-form-foot"><Button type="submit" variant="snLine" size="fit">Preview note</Button><p className="sn-hint">Reviewed before appearing in the issue.</p></div>
      </form>
    </>}

    {stage === "preview" && <>
      <DialogDescription className="sn-dialog-deck">This is exactly what would be public.</DialogDescription>
      <div className="sn-field sn-name"><label htmlFor={`${id}-name`}>Published under the name</label><input id={`${id}-name`} required maxLength={L.nameMax} autoComplete="nickname" value={shownName} onChange={e => setName(e.target.value)} /></div>
      <div className="sn-sheet"><StyleNoteFull note={{ kind: "style_note", angle, topic: words.connection, title: words.title.trim(), styling_idea: words.view.trim(), extra_notes: "", author_display_name: shownName, tags: editing?.tags ?? [],
        song_track: words.songTitle.trim(), song_artist: words.songArtist.trim(), song_reason: words.songReason.trim(), photo_alts: alts, photo_urls: photos.map(p => p.url) }} /></div>
      <p className="sn-problem" role="alert">{problem}</p>
      <div className="sn-form-foot sn-two"><Button variant="snLine" size="fit" disabled={busy} onClick={() => go("write")}>Back to edit</Button>
        <Button variant="snSolid" size="fit" disabled={busy} onClick={() => void submit()}>{busy && <LoaderCircle className="motion-safe:animate-spin" aria-hidden />}{busy ? "Sending…" : signedIn ? "Submit for review" : "Sign in to submit"}</Button></div>
      <p className="sn-hint">{signedIn ? "An editor reads every note before it is published." : "Signing in keeps everything you wrote. Photos stay too, unless you sign in with Google, which leaves this page."}</p>
    </>}

    {stage === "sent" && <div className="sn-sent">
      <p className="sn-tick" aria-hidden><Check /></p>
      <DialogDescription className="sn-dialog-deck" role="status">Your note is in review. It is not public yet.</DialogDescription>
      <div className="sn-form-foot sn-two"><Button variant="snLine" size="fit" onClick={() => { onOpenChange(false); onMyNotes(); }}>View my notes</Button>
        <Button variant="snSolid" size="fit" onClick={() => onOpenChange(false)}>Return to the issue <ArrowRight aria-hidden /></Button></div>
    </div>}
    <AuthDialog open={authOpen} onOpenChange={setAuthOpen} onSignedIn={onSignedIn} />
  </DialogContent></Dialog>;
}

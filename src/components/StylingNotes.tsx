// Style Notes, the readers' section of the issue: what other people made of it, and where to add your own. Reading, loading,
// nothing published yet and "couldn't load" are four different things here and never stand in for one another.
import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, X } from "lucide-react";
import { AuthDialog } from "@/components/AuthDialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { ISSUE_NUMBER, leadStory } from "@/lib/editorial-home";
import { toggleSavedNote, useSavedNotes } from "@/lib/saved-notes";
import { ANGLE_IDS, ANGLES, angleOf, featuredOf, type Angle } from "@/lib/style-notes";
import { deleteStylingNote, featureStylingNote, getStylingNotesWorkspace, listApprovedStylingNotes, reviewStylingNote, type StylingNoteView } from "@/lib/styling-notes.functions";
import { StyleNoteComposer } from "./StyleNoteComposer";
import { isSample, NoteToWantList, SaveNote, StyleNoteCard, StyleNoteFull, StyleNoteSkeleton, type ReadStory } from "./StyleNoteParts";

export { AuthDialog }; // its first home; other rooms still ask for it here

type Workspace = Awaited<ReturnType<typeof getStylingNotesWorkspace>>;
type Load<T> = { state: "loading" } | { state: "failed" } | { state: "ready"; data: T };
type View = "all" | Angle | "mine" | "review";
const STATUS = { pending: "In review", approved: "Published", rejected: "Changes requested" } as const;
const PAGE = 6;

export function StylingNotes({ samples = [], onRead }: { samples?: readonly StylingNoteView[]; onRead?: ReadStory }) {
  const listPublic = useServerFn(listApprovedStylingNotes), getWorkspace = useServerFn(getStylingNotesWorkspace);
  const [notes, setNotes] = useState<Load<StylingNoteView[]>>({ state: "loading" });
  const [mine, setMine] = useState<Load<Workspace>>({ state: "loading" });
  const [signedIn, setSignedIn] = useState(false);
  const [view, setView] = useState<View>("all"), [shown, setShown] = useState(PAGE);
  const [reading, setReading] = useState<StylingNoteView | null>(null);
  const [composing, setComposing] = useState(false), [editing, setEditing] = useState<StylingNoteView | null>(null);
  const [authOpen, setAuthOpen] = useState(false), [recovering, setRecovering] = useState(false);
  const [said, setSaid] = useState(""), [live, setLive] = useState(false); // a message is only announced if its element was there first
  const views = useRef<HTMLDivElement>(null);
  // Closing a note or the form puts focus back on the button that opened it (Safari doesn't focus a clicked button, so it's noted here).
  const opener = useRef<HTMLElement | null>(null);
  const goBack = (event: Event) => { event.preventDefault(); (opener.current?.isConnected ? opener.current : views.current?.querySelector<HTMLElement>("[aria-pressed=true]"))?.focus({ preventScroll: true }); };

  const loadNotes = useCallback(async (quiet = false) => {
    if (!quiet) setNotes({ state: "loading" });
    try { const { notes: data } = await listPublic(); setNotes({ state: "ready", data }); }
    catch { setNotes(was => quiet && was.state === "ready" ? was : { state: "failed" }); }
  }, [listPublic]);
  const loadMine = useCallback(async () => {
    try { const data = await getWorkspace(); setMine({ state: "ready", data }); }
    catch { setMine({ state: "failed" }); }
  }, [getWorkspace]);

  useEffect(() => {
    setLive(true);
    // A password-reset link lands here with "type=recovery" in the address; Supabase clears it once read.
    if (/[#&]type=recovery\b/.test(window.location.hash)) { setRecovering(true); setAuthOpen(true); }
    void loadNotes();
    void supabase.auth.getSession().then(({ data }) => { if (data.session) { setSignedIn(true); void loadMine(); } }).catch(() => {});
    const { data } = supabase.auth.onAuthStateChange(event => {
      if (event === "PASSWORD_RECOVERY") { setRecovering(true); setAuthOpen(true); return; }
      if (event === "SIGNED_OUT") { setSignedIn(false); setMine({ state: "loading" }); setView(v => v === "review" ? "all" : v); }
      else if (event === "SIGNED_IN" || event === "USER_UPDATED") { setSignedIn(true); void loadMine(); }
    });
    return () => data.subscription.unsubscribe();
    // Once per visit: the loaders are stable server calls.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const write = (note: StylingNoteView | null = null) => { setEditing(note); setComposing(true); };
  const show = (next: View) => { setView(next); setShown(PAGE); };
  const workspace = mine.state === "ready" ? mine.data : null;
  const everything = notes.state === "ready" ? notes.data : [];
  const showSamples = notes.state === "ready" && everything.length === 0;
  const listed = (showSamples ? samples : everything).filter(n => view === "all" || angleOf(n) === view);
  const lead = showSamples ? listed[0] ?? null : view === "all" ? featuredOf(listed) : null;
  const rest = listed.filter(n => n !== lead);
  const collection = view !== "mine" && view !== "review";
  const tab = (id: View, label: string) => <Button key={id} variant="snTab" size="none" aria-pressed={view === id} onClick={() => show(id)}>{label}</Button>;

  return <section className="sn" id="styling-notes" aria-labelledby="styling-notes-title" onClickCapture={e => { if (e.currentTarget.contains(e.target as Node)) opener.current = (e.target as Element).closest("button"); }}>
    <header className="sn-head">
      <p className="sn-kicker"><span>The readers’ edit</span><i aria-hidden>/</i><span>Issue {ISSUE_NUMBER}</span></p>
      <h2 id="styling-notes-title">Style Notes</h2>
      <p className="sn-deck">Your take. Your spin. Your connection.</p>
      <p className="sn-about">Personal notes on the clothes, sounds and ideas in this issue.</p>
      <Button variant="snPill" size="fit" onClick={() => write()}>Write a note <ArrowRight aria-hidden /></Button>
    </header>
    <div className="sn-issue"><p><span className="sn-kicker">Current issue</span><span className="sn-issue-name"><b>{ISSUE_NUMBER}</b> Leads with “{leadStory.title}”</span></p><a href="/home#eh-lead-title">Explore the issue <ArrowRight aria-hidden /></a></div>
    <div ref={views} className="sn-views" role="group" aria-label="Show">
      {tab("all", "All notes")}{ANGLE_IDS.map(a => tab(a, ANGLES[a].many))}<span className="sn-views-own">{tab("mine", "My notes")}{workspace?.canModerate && tab("review", `Review (${workspace.queue.length})`)}</span>
    </div>
    <p className="sr-only" role="status">{live && collection && notes.state === "loading" ? "Loading Style Notes" : said}</p>

    {collection && notes.state === "loading" && <StyleNoteSkeleton />}
    {collection && notes.state === "failed" && <div className="sn-blank" role="alert"><h3>The notes couldn’t be loaded.</h3><p>That’s a problem on our side, not an empty page. You can still write one.</p><div><Button variant="snPill" size="fit" onClick={() => void loadNotes()}>Retry</Button></div></div>}
    {collection && notes.state === "ready" && <>
      {(showSamples || !listed.length) && <div className="sn-blank"><h3>{showSamples && view === "all" ? "The first perspective could be yours." : `No ${view === "all" ? "notes" : ANGLES[view as Angle].many.toLowerCase()} yet.`}</h3>
        <p>{showSamples && listed.length ? `No reader’s note has been published yet. ${listed.length > 1 ? "These are samples" : "This is a sample"} we wrote to show the format.` : showSamples ? "No reader’s note has been published yet." : "Readers have taken other angles so far. Yours could open this one."}</p>
        <div><Button variant={showSamples && view === "all" ? "snText" : "snPill"} size={showSamples && view === "all" ? "none" : "fit"} onClick={() => write()}>Write a note <ArrowRight aria-hidden /></Button></div></div>}
      {lead && <StyleNoteCard lead note={lead} onOpen={setReading} onRead={onRead} />}
      {rest.length > 0 && <div className="sn-grid">{rest.slice(0, shown).map(note => <StyleNoteCard key={note.id} note={note} onOpen={setReading} onRead={onRead} />)}</div>}
      {rest.length > shown && <Button variant="snLine" size="fit" className="sn-older" onClick={() => setShown(shown + PAGE)}>Show more notes</Button>}
    </>}

    {view === "mine" && <MyNotes signedIn={signedIn} mine={mine} published={everything} onSignIn={() => setAuthOpen(true)} onRetry={() => { setMine({ state: "loading" }); void loadMine(); }} onWrite={write} onOpen={setReading}
      onDeleted={async () => { setSaid("Note deleted."); await Promise.all([loadMine(), loadNotes(true)]); }} />}
    {view === "review" && workspace?.canModerate && <Review queue={workspace.queue} onRead={onRead} onDone={async word => { setSaid(word); await Promise.all([loadMine(), loadNotes(true)]); }} />}

    <Dialog open={reading !== null} onOpenChange={open => { if (!open) setReading(null); }}>{reading && <DialogContent className="sn-dialog sn-read" aria-describedby={undefined} onCloseAutoFocus={goBack}>
      <header className="sn-dialog-head"><DialogTitle className="sn-kicker">Style Note</DialogTitle><Button variant="snText" size="round" aria-label="Close" onClick={() => setReading(null)}><X aria-hidden /></Button></header>
      <StyleNoteFull note={reading} sample={isSample(reading)} onRead={onRead && (story => { setReading(null); onRead(story); })} />
      {!isSample(reading) && <div className="sn-read-foot">
        {reading.status === "approved" ? <><SaveNote note={reading} /><NoteToWantList note={reading} />{workspace?.canModerate && <Feature note={reading} on={featuredOf(everything)?.id === reading.id} onDone={() => loadNotes(true)} />}</>
          : <p className="sn-hint">{STATUS[reading.status]}. Only you and our editors can see this.</p>}
      </div>}
    </DialogContent>}</Dialog>
    <StyleNoteComposer open={composing} onOpenChange={setComposing} onClosed={goBack} editing={editing} signedIn={signedIn} publicName={workspace?.displayName ?? ""}
      onSignedIn={async () => { setSignedIn(true); await loadMine(); }} onSent={async () => { await Promise.all([loadMine(), loadNotes(true)]); }}
      onMyNotes={() => { show("mine"); requestAnimationFrame(() => views.current?.scrollIntoView?.({ block: "start" })); }} />
    <AuthDialog open={authOpen} onOpenChange={setAuthOpen} initialMode={recovering ? "reset" : "signin"} onPasswordUpdated={() => setRecovering(false)} onSignedIn={loadMine} />
  </section>;
}

function MyNotes({ signedIn, mine, published, onSignIn, onRetry, onWrite, onOpen, onDeleted }: { signedIn: boolean; mine: Load<Workspace>; published: readonly StylingNoteView[]; onSignIn: () => void; onRetry: () => void; onWrite: (note?: StylingNoteView | null) => void; onOpen: (note: StylingNoteView) => void; onDeleted: () => Promise<void> }) {
  const saved = useSavedNotes();
  return <div className="sn-mine">
    {!signedIn ? <div className="sn-blank"><h3>Your notes live here.</h3><p>Sign in to see what you’ve sent and where it is in review.</p><div><Button variant="snPill" size="fit" onClick={onSignIn}>Sign in</Button></div></div>
      : mine.state === "loading" ? <StyleNoteSkeleton />
      : mine.state === "failed" ? <div className="sn-blank" role="alert"><h3>Your notes couldn’t be loaded.</h3><p>They’re safe: we just couldn’t reach them.</p><div><Button variant="snPill" size="fit" onClick={onRetry}>Retry</Button></div></div>
      : mine.data.own.length === 0 ? <div className="sn-blank"><h3>You haven’t sent a note yet.</h3><p>When you do, its progress shows here.</p><div><Button variant="snPill" size="fit" onClick={() => onWrite()}>Write a note <ArrowRight aria-hidden /></Button></div></div>
      : <ul className="sn-rows">{mine.data.own.map(note => <OwnNote key={note.id} note={note} onOpen={onOpen} onEdit={onWrite} onDeleted={onDeleted} />)}</ul>}
    {saved.length > 0 && <section aria-labelledby="sn-saved"><h3 id="sn-saved" className="sn-kicker">Saved on this device</h3><ul className="sn-rows">{saved.map(kept => {
      const note = published.find(n => n.id === kept.id);
      return <li key={kept.id}><div><h4>{kept.title}</h4><p className="sn-hint">By {kept.by}{note ? "" : ". Not on the page right now."}</p></div><div className="sn-row-does">{note && <Button variant="snText" size="none" aria-label={`Read note: ${kept.title}`} onClick={() => onOpen(note)}>Read</Button>}<Button variant="snText" size="none" aria-label={`Remove from saved: ${kept.title}`} onClick={() => toggleSavedNote(kept)}>Remove</Button></div></li>;
    })}</ul></section>}
  </div>;
}

function OwnNote({ note, onOpen, onEdit, onDeleted }: { note: StylingNoteView; onOpen: (note: StylingNoteView) => void; onEdit: (note: StylingNoteView) => void; onDeleted: () => Promise<void> }) {
  const remove = useServerFn(deleteStylingNote);
  const [sure, setSure] = useState(false), [problem, setProblem] = useState("");
  const drop = async () => {
    if (!sure) { setSure(true); return; }
    try { await remove({ data: { id: note.id } }); await onDeleted(); } catch { setSure(false); setProblem("It couldn’t be deleted. Try again."); }
  };
  return <li><div><p className="sn-state" data-status={note.status}>{STATUS[note.status]}</p><h4>{note.title}</h4>
    {note.status === "rejected" && note.rejection_reason && <p className="sn-asked">{note.rejection_reason}</p>}{problem && <p className="sn-error" role="alert">{problem}</p>}</div>
    <div className="sn-row-does"><Button variant="snText" size="none" aria-label={`Read note: ${note.title}`} onClick={() => onOpen(note)}>Read</Button>
      {note.kind !== "runway_opinion" && <Button variant="snText" size="none" aria-label={`Edit ${note.title}`} onClick={() => onEdit(note)}>Edit</Button>}
      <Button variant="snText" size="none" aria-label={sure ? `Delete ${note.title} for good` : `Delete ${note.title}`} onBlur={() => setSure(false)} onClick={() => void drop()}>{sure ? "Delete for good?" : "Delete"}</Button></div></li>;
}

/** The editors' queue: publish a note, or send it back saying what to change. */
function Review({ queue, onRead, onDone }: { queue: readonly StylingNoteView[]; onRead?: ReadStory | undefined; onDone: (word: string) => Promise<void> }) {
  if (!queue.length) return <div className="sn-blank"><h3>Nothing waiting for review.</h3></div>;
  return <ul className="sn-queue">{queue.map(note => <ReviewNote key={note.id} note={note} onRead={onRead} onDone={onDone} />)}</ul>;
}
function ReviewNote({ note, onRead, onDone }: { note: StylingNoteView; onRead?: ReadStory | undefined; onDone: (word: string) => Promise<void> }) {
  const review = useServerFn(reviewStylingNote);
  const [asking, setAsking] = useState(false), [reason, setReason] = useState(""), [busy, setBusy] = useState(false), [problem, setProblem] = useState("");
  const decide = async (decision: "approved" | "rejected") => {
    setBusy(true); setProblem("");
    try { await review({ data: { id: note.id, decision, ...(decision === "rejected" ? { reason } : {}) } }); await onDone(decision === "approved" ? "Note published." : "Changes requested."); }
    catch { setProblem("That didn’t save. Try again."); } finally { setBusy(false); }
  };
  return <li><StyleNoteFull note={note} onRead={onRead} />
    {asking && <div className="sn-field"><label htmlFor={`sn-reason-${note.id}`}>What should change? The author sees this.</label><textarea id={`sn-reason-${note.id}`} rows={3} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} /></div>}
    {problem && <p className="sn-error" role="alert">{problem}</p>}
    <div className="sn-form-foot sn-two">{asking ? <><Button variant="snLine" size="fit" disabled={busy} onClick={() => setAsking(false)}>Cancel</Button><Button variant="snSolid" size="fit" disabled={busy || !reason.trim()} onClick={() => void decide("rejected")}>Send back</Button></>
      : <><Button variant="snLine" size="fit" disabled={busy} onClick={() => setAsking(true)}>Request changes</Button><Button variant="snSolid" size="fit" disabled={busy} onClick={() => void decide("approved")}>Publish</Button></>}</div></li>;
}
function Feature({ note, on, onDone }: { note: StylingNoteView; on: boolean; onDone: () => Promise<void> }) {
  const feature = useServerFn(featureStylingNote), [problem, setProblem] = useState("");
  return <><Button variant="snText" size="none" onClick={async () => { try { await feature({ data: { id: note.id, featured: !on } }); setProblem(""); await onDone(); } catch { setProblem("That didn’t save. Try again."); } }}>{on ? "Stop featuring" : "Feature this note"}</Button>{problem && <p className="sn-error" role="alert">{problem}</p>}</>;
}

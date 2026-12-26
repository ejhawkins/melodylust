// "Show us the look": choose a runway photo, see it privately, have the clothes read. The photo stays in this panel's memory
// and is forgotten as soon as the panel closes.
import { useEffect, useId, useRef, useState, type DragEvent } from "react";
import { ArrowRight, Camera, Image as ImageIcon, LoaderCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EXAMPLE_LOOK, type LookAnswer, type LookPiece } from "@/lib/look-photo";
import { readLookPhoto } from "@/lib/look-photo.functions";
import { PHOTO_TYPES, preparePhoto, type PhotoProblem } from "@/lib/photo-file";

const TROUBLE: Record<PhotoProblem | Exclude<LookAnswer["status"], "ok">, string> = {
  type: "That file isn’t a photo we can open. Choose a JPG, PNG or WebP.",
  size: "That photo is over 25 MB. Choose a smaller one, or a screenshot of it.",
  unreadable: "We couldn’t open that photo. Try another, or a screenshot of it.",
  no_clothes: "We couldn’t find any clothes in that photo. Try one that shows the whole look.",
  not_configured: "Photo reading isn’t connected yet. You can still see an example below.",
  rate_limited: "That’s all the photos for today. Come back tomorrow, or search by artist.",
  unavailable: "We couldn’t read that photo just now. Please try again.",
};

/** A blazer on a hanger, in one line: what the frame holds until there is a photo. */
const Hanger = () => <svg viewBox="0 0 200 210" aria-hidden="true">
  <path d="M97 26a9 9 0 1 1 10 8q-6 3-6 10v6M101 50 64 66q-14 6-18 24L28 172l22 6 14-62v84h72v-84l14 62 22-6-18-82q-4-18-18-24ZM84 57l17 55 17-55M101 112v88M84 57l-10 26 12 4M118 57l10 26-12 4" />
</svg>;

export function PhotoPanel({ open, onClose, onLook }: { open: boolean; onClose: () => void; onLook: (pieces: LookPiece[], example: boolean) => void }) {
  const dialog = useRef<HTMLDialogElement>(null), camera = useRef<HTMLInputElement>(null), library = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState("");
  const [busy, setBusy] = useState(false);
  const [trouble, setTrouble] = useState("");
  const [over, setOver] = useState(false);
  const turn = useRef(0); // a cancelled or replaced reading must not answer later
  const title = useId();
  const forget = () => { turn.current++; setPhoto(""); setBusy(false); setTrouble(""); setOver(false); };
  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
    if (!open) forget();
  }, [open]);

  async function choose(file: File | undefined) {
    if (!file || busy) return;
    const mine = ++turn.current;
    setTrouble("");
    const ready = await preparePhoto(file);
    if (mine !== turn.current) return;
    if ("problem" in ready) { setPhoto(""); setTrouble(TROUBLE[ready.problem]); } else setPhoto(ready.photo);
  }
  async function read() {
    const mine = ++turn.current;
    setBusy(true); setTrouble("");
    const answer: LookAnswer = await readLookPhoto({ data: { photo } }).catch(() => ({ status: "unavailable" as const }));
    if (mine !== turn.current) return;
    setBusy(false);
    if (answer.status === "ok") onLook(answer.pieces, false); else setTrouble(TROUBLE[answer.status]);
  }
  const picker = (ref: typeof camera, capture: boolean) => <input ref={ref} type="file" accept={PHOTO_TYPES} {...(capture ? { capture: "environment" as const } : {})} hidden
    data-testid={capture ? "camera" : "library"} onChange={e => { void choose(e.target.files?.[0]); e.target.value = ""; }} />;
  const drop = (e: DragEvent) => { e.preventDefault(); setOver(false); void choose(e.dataTransfer.files[0]); };

  return <dialog ref={dialog} className="sd-panel" aria-labelledby={title} onClose={() => { forget(); onClose(); }}
    onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}>
    <div className="sd-panel-top"><h1 id={title}>Show us the look.</h1><Button variant="deskLink" size="none" aria-label="Close" onClick={onClose}><X aria-hidden /></Button></div>
    {picker(camera, true)}{picker(library, false)}
    <div className="sd-panel-pick">
      <Button variant="deskWant" size="none" className="sd-take" disabled={busy} onClick={() => camera.current?.click()}><Camera aria-hidden />Take a photo</Button>
      <Button variant="deskWant" size="none" disabled={busy} onClick={() => library.current?.click()}><ImageIcon aria-hidden />Choose a photo</Button>
    </div>
    <p className="sd-panel-note">We read the clothes, not the person. <span>Your photo is never published. It’s sent once to our AI reader, and we don’t keep it.</span></p>
    <figure className="sd-panel-frame" data-over={over}>
      {photo ? <img src={photo} alt="The photo you chose" /> : <Hanger />}
      <figcaption>{photo ? "Private preview" : <><span className="sd-panel-drop">Drop a photo here</span><span className="sd-panel-wait">Private preview</span></>}</figcaption>
    </figure>
    <p role="status" className="sd-panel-status">{busy ? "Finding the pieces in your photo…" : trouble}</p>
    <Button variant="deskGo" size="none" className="sd-panel-read" disabled={!photo || busy} onClick={() => void read()}>{busy ? <><LoaderCircle className="motion-safe:animate-spin" aria-hidden />Reading</> : <>Read this look <ArrowRight aria-hidden /></>}</Button>
    <div className="sd-panel-more">
      {busy ? <Button variant="deskLink" size="none" onClick={() => { turn.current++; setBusy(false); }}>Cancel</Button>
        : photo ? <Button variant="deskLink" size="none" onClick={() => library.current?.click()}>Choose another</Button> : null}
      {!busy && <Button variant="deskLink" size="none" onClick={() => onLook(EXAMPLE_LOOK, true)}>See an example</Button>}
    </div>
  </dialog>;
}

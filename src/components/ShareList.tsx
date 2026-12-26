// One Share button for the Want List. It shows the page a friend will open, live, while the reader chooses what goes on it
// (everything, the fashion, the playlist, or just the ticked ones), then hands over its link, or a picture of the same choice.
import { useEffect, useRef, useState } from "react";
import { Check, LoaderCircle, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { renderShareCard, SHARE_SIZES, shareOrDownload, type ShareFormat } from "@/lib/share-card";
import { countList, MAX_SHARED, PREVIEW, shareLink } from "@/lib/shared-list";
import type { WishItem } from "@/lib/wishlist";

/** For pages opened without https, such as the preview on your own Wi-Fi, where the browser holds back its clipboard. */
function copyByHand(text: string, near: HTMLElement | null) {
  const field = Object.assign(document.createElement("textarea"), { value: text, readOnly: true });
  field.style.cssText = "position:fixed;top:0;opacity:0";
  const focused = document.activeElement as HTMLElement | null;
  (near ?? document.body).append(field); // inside the dialog, which keeps focus to itself
  field.select();
  try { return document.execCommand("copy"); } catch { return false; } finally { field.remove(); focused?.focus({ preventScroll: true }); }
}

/** The page itself in a small window. A new choice replaces the address in place, so Back never steps through old ones. */
function PagePreview({ link }: { link: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [first] = useState(link), shown = useRef(link);
  useEffect(() => {
    if (shown.current === link) return;
    shown.current = link;
    frame.current?.contentWindow?.location.replace(link);
  }, [link]);
  return <iframe ref={frame} name={PREVIEW} src={first} title="The page your link opens" allow="autoplay; encrypted-media" />;
}

const SETS = [["all", "Everything"], ["piece", "Fashion"], ["song", "Playlist"]] as const;

export function ShareList({ items }: { items: readonly WishItem[] }) {
  const [open, setOpen] = useState(false);
  const [left, setLeft] = useState<string[]>([]); // what the reader has taken out
  const [link, setLink] = useState("");
  const [page, setPage] = useState(""); // the last page made, which stays up while the next is
  const [said, setSaid] = useState("");
  const [drawing, setDrawing] = useState<ShareFormat | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const latest = [...items].reverse();
  const chosen = latest.filter(i => !left.includes(i.id)).slice(0, MAX_SHARED);
  const count = (kind: string) => items.filter(i => kind === "all" || i.kind === kind).length;
  const isSet = (kind: string) => items.every(i => left.includes(i.id) !== (kind === "all" || i.kind === kind));
  const key = chosen.map(i => i.id).join();

  // Made as soon as the choice changes, so the phone's share sheet opens on the tap itself.
  useEffect(() => {
    let current = true;
    setLink("");
    if (open && chosen.length) shareLink(chosen, window.location.origin).then(url => { if (current) { setLink(url); setPage(url); } }, () => { if (current) setSaid("The link could not be made. Try fewer things."); });
    return () => { current = false; };
  }, [open, key]);
  useEffect(() => {
    if (!said) return;
    const hush = window.setTimeout(() => setSaid(""), 4000);
    return () => window.clearTimeout(hush);
  }, [said]);

  const send = async () => {
    setSaid("");
    if (navigator.share) {
      try { await navigator.share({ title: "From my Want List", text: `${countList(chosen)}, from Melodylust`, url: link }); return; }
      catch (e) { if ((e as Error).name === "AbortError") return; }
    }
    try { await navigator.clipboard.writeText(link); setSaid("Link copied"); }
    catch { setSaid(copyByHand(link, box.current) ? "Link copied" : "Copy failed. The link is shown below."); }
  };
  const draw = async (format: ShareFormat) => {
    setDrawing(format); setSaid("");
    try { if (await shareOrDownload(await renderShareCard(chosen, format), format) === "downloaded") setSaid("Picture saved"); }
    catch { setSaid("The picture could not be made. The link still works."); }
    finally { setDrawing(null); }
  };

  return <Dialog open={open} onOpenChange={next => { setOpen(next); if (next) { setLeft([]); setSaid(""); setPage(""); } }}>
    <DialogTrigger asChild><Button variant="outline" disabled={!items.length}><Share2 aria-hidden="true" /> Share</Button></DialogTrigger>
    <DialogContent ref={box} className="want-share">
      <div className="want-share-page" data-empty={!chosen.length}>{page ? <PagePreview link={page} /> : <p>Opening your page…</p>}</div>
      <div className="want-share-choose">
      <DialogTitle>Your share page</DialogTitle>
      <DialogDescription>This is what your link opens. Your notes and uploaded photos stay with you.</DialogDescription>
      {count("piece") > 0 && count("song") > 0 && <div className="want-share-sets" role="group" aria-label="What to share">
        {SETS.map(([kind, label]) => <Button key={kind} variant="deskChip" size="none" aria-pressed={isSet(kind)} onClick={() => setLeft(items.filter(i => kind !== "all" && i.kind !== kind).map(i => i.id))}>{label} <small>{count(kind)}</small></Button>)}
      </div>}
      <details className="want-share-pick"><summary>Choose one by one</summary><ul className="want-share-items" aria-label="On your list">{latest.map(i => <li key={i.id}><label>
        <input type="checkbox" checked={!left.includes(i.id)} onChange={() => setLeft(ids => ids.includes(i.id) ? ids.filter(id => id !== i.id) : [...ids, i.id])} />
        <span data-kind={i.kind}>{i.name}</span><small>{i.kind === "piece" ? "Fashion" : "Song"}</small>
      </label></li>)}</ul></details>
      <Button className="want-share-send" disabled={!link} onClick={() => void send()}>{said === "Link copied" ? <Check aria-hidden="true" /> : <Share2 aria-hidden="true" />}{chosen.length ? `Share ${countList(chosen)}` : "Pick something to share"}</Button>
      <p className="want-share-said" role="status">{said}</p>
      {said.startsWith("Copy failed") && <input className="want-share-link" readOnly value={link} aria-label="Your link" onFocus={e => e.target.select()} />}
      <div className="want-share-pictures"><span>Or as a picture</span>
        {(Object.keys(SHARE_SIZES) as ShareFormat[]).map(f => <Button key={f} variant="deskLink" size="none" disabled={!chosen.length || drawing !== null} onClick={() => void draw(f)}>{drawing === f && <LoaderCircle className="motion-safe:animate-spin" aria-hidden="true" />}{SHARE_SIZES[f].label}</Button>)}
      </div>
      </div>
    </DialogContent>
  </Dialog>;
}

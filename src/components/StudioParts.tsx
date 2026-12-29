// The pieces every My Songs screen shares: a song's cover, the line that says what just happened, and the sheet itself.
import { useRef, type ReactNode } from "react";
import { ArrowUpRight, Check, CircleAlert, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useAlbumArt } from "@/lib/album-art";
import type { NewTrack } from "@/lib/studio";

/** The record that stands in for a cover nobody has, and opens an empty collection. */
export const RecordMotif = ({ className = "" }: { className?: string }) => <span className={`ms-record ${className}`} aria-hidden />;

/** A song's album art: its own, or its record's cover from Spotify when it came in without one. The square is kept either way.
 *  Apple's covers link to the song at Apple Music, as Apple asks. */
export function SongArt({ song }: { song: NewTrack }) {
  const fetched = useAlbumArt(song.art ? null : song.spotify);
  const art = song.art ?? fetched;
  const inside = art ? <img src={art} alt="" width={300} height={300} loading="lazy" /> : <RecordMotif />;
  return song.apple && !song.spotify
    ? <a className="ms-art" href={song.apple} target="_blank" rel="noopener noreferrer" aria-label={`${song.title} on Apple Music`}>{inside}</a>
    : <span className="ms-art">{inside}</span>;
}

export const SavedMark = ({ children = "Saved" }: { children?: ReactNode }) => <span className="ms-saved"><span className="ms-tick" aria-hidden><Check /></span>{children}</span>;

export type Notice = { tone: "done" | "note" | "problem"; text: string; actions?: { label: string; onClick: () => void }[] };
/** What just happened, said aloud without moving focus. The region is always on the page, so a change in it is announced. */
export function NoticeLine({ notice, onClose }: { notice: Notice | null; onClose: () => void }) {
  return (
    <div className="ms-notice" data-tone={notice?.tone} data-on={notice !== null}>
      <p role="status">{notice && <>{notice.tone === "done" ? <span className="ms-tick" aria-hidden><Check /></span> : <CircleAlert aria-hidden />}<span>{notice.text}</span></>}</p>
      {notice?.actions && <div>{notice.actions.map(a => <Button key={a.label} variant="msText" size="none" onClick={a.onClick}>{a.label}</Button>)}</div>}
      {notice && <Button variant="msIcon" size="round" aria-label="Dismiss this message" onClick={onClose}><X /></Button>}
    </div>
  );
}

export const AppleLink = ({ song }: { song: NewTrack }) => song.apple ? <a className="ms-link" href={song.apple} target="_blank" rel="noopener noreferrer">Apple Music<ArrowUpRight aria-hidden /><span className="sr-only"> page for {song.title}</span></a> : null;

/** A sheet from the bottom on phones and a dialog on wider screens. It gives focus back to whatever opened it; when
 *  that has gone, to the sheet still open underneath or else to Add a song. */
export function StudioSheet({ title, note, opener, focusFirst, onClose, children }: {
  title: string; note: string;
  /** What to focus on closing; read when it opens. */
  opener?: HTMLElement | null | undefined;
  /** A selector for what to focus on opening. */
  focusFirst?: string;
  onClose: () => void; children: ReactNode;
}) {
  const back = useRef<HTMLElement | null>(opener ?? (typeof document === "undefined" ? null : document.activeElement as HTMLElement | null));
  const body = useRef<HTMLDivElement>(null);
  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent ref={body} className="ms ms-sheet"
        onOpenAutoFocus={e => { const first = focusFirst && body.current?.querySelector<HTMLElement>(focusFirst); if (first) { e.preventDefault(); first.focus(); } }}
        onCloseAutoFocus={e => { e.preventDefault(); const land = document.querySelector<HTMLElement>("[data-land]"); if (land) { land.scrollIntoView({ block: "center" }); land.focus({ preventScroll: true }); return; } const to = back.current?.isConnected && back.current !== document.body ? back.current : document.querySelector<HTMLElement>(".ms-sheet") ?? document.querySelector<HTMLElement>("[data-add-song]"); to?.focus({ preventScroll: true }); }}>
        <header className="ms-sheet-head">
          <DialogTitle className="ms-sheet-title">{title}</DialogTitle>
          <DialogClose asChild><Button variant="msIcon" size="round" aria-label="Close"><X /></Button></DialogClose>
        </header>
        <DialogDescription className="ms-sheet-note">{note}</DialogDescription>
        {children}
      </DialogContent>
    </Dialog>
  );
}

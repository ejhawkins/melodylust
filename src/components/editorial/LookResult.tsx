// What a photo gets: the pieces as words on hangers, who made them when we can say so, the sound and the reading. The photo
// itself never appears here.
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cleanTags, soundFor, type LookArticle, type LookPiece, type Maker } from "@/lib/look-photo";
import { findLookArticles } from "@/lib/look-photo.functions";
import { ERA_STATUS } from "@/lib/runway-radio";
import { OutfitRail } from "./DeskType";
import { usePlayer } from "./EditorialPlayer";
import { DeskHead, List, month, WantButton } from "./StylustDesk";

function MakerLine({ maker }: { maker: Maker }) {
  if (maker.status === "unknown") return <p className="sd-maker">Designer not identified.</p>;
  if (maker.status === "confirmed") return <p className="sd-maker">Confirmed: {maker.url ? <a href={maker.url} target="_blank" rel="noopener noreferrer">{maker.name}</a> : <b>{maker.name}</b>}</p>;
  return <details className="sd-maker"><summary>Likely: <b>{maker.name}</b> <span>See why</span></summary><p>{maker.why}</p></details>;
}

function Piece({ piece, at, onFix }: { piece: LookPiece; at: number; onFix: (piece: LookPiece) => void }) {
  const [fixing, setFixing] = useState(false);
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget), name = String(form.get("name") ?? "").trim();
    if (!name) return;
    onFix({ ...piece, name, tags: cleanTags(String(form.get("tags") ?? "").split(",")) });
    setFixing(false);
  };
  return <li>
    <OutfitRail pieces={[piece]} from={at} />
    {fixing ? <form className="sd-fix" onSubmit={save}>
      <label>Piece<input name="name" defaultValue={piece.name} maxLength={40} required autoFocus /></label>
      <label>Tags, with commas between<input name="tags" defaultValue={piece.tags.join(", ")} maxLength={120} /></label>
      <div className="sd-hung-foot"><Button variant="deskLink" size="none" type="submit">Save</Button><Button variant="deskLink" size="none" onClick={() => setFixing(false)}>Cancel</Button></div>
    </form> : <>
      <h4>{piece.name}</h4>
      {piece.detail && <p>{piece.detail}</p>}
      {piece.tags.length > 0 && <ul className="sd-tags" aria-label={`${piece.name}: tags`}>{piece.tags.map(t => <li key={t}>{t}</li>)}</ul>}
      <MakerLine maker={piece.maker} />
      <div className="sd-hung-foot">
        <WantButton variant="deskLink" item={{ kind: "piece", name: piece.name, detail: [piece.detail, piece.tags.join(", ")].filter(Boolean).join(" "), link: "", note: "", from: "Stylust: your photo" }} />
        <Button variant="deskLink" size="none" className="sd-fix-link" aria-label={`Not right? Fix ${piece.name}`} onClick={() => setFixing(true)}>Not right? Fix it.</Button>
      </div>
    </>}
  </li>;
}

function Sound({ pieces }: { pieces: readonly LookPiece[] }) {
  const player = usePlayer();
  const match = soundFor(pieces);
  const tracks = match?.era.tracks, loaded = !!tracks && player.era === tracks;
  const track = loaded ? player.track : tracks?.[0];
  const state = loaded && player.playing ? "playing" : loaded && player.positionMs > 0 ? "paused" : "ready";
  return <section className="sd-heard" aria-label="The sound">
    <div><h3 className="sd-kicker">The sound</h3><h4>Heard at the show</h4><p>We do not have a source for this show’s music yet.</p></div>
    <div><h4>Sounds like this look</h4>
      {match && tracks && track ? <><div className="sd-heard-song" data-playing={state === "playing"}>
        <Button variant="deskGo" size="none" aria-label={`${state === "playing" ? "Pause" : "Play"} ${track.title} by ${track.artist}`} onClick={() => player.playEra(tracks)}>{state === "playing" ? <Pause aria-hidden /> : <Play aria-hidden />}</Button>
        <p><b>{track.title}</b>{track.artist}</p>
      </div><p className="sd-heard-why">Our match, not the show’s music: {match.era.label}, on {match.because.join(", ")}.</p></>
        : <p>No match in our radio eras yet. Fix a tag, or add a decade such as 70s.</p>}
    </div>
    <div><Button variant="deskLink" size="none" asChild><Link to="/radio">Tune in <ArrowRight aria-hidden /></Link></Button>{match && <p className="sd-kicker" role="status">{ERA_STATUS[state]}</p>}</div>
  </section>;
}

function Reading({ pieces }: { pieces: readonly LookPiece[] }) {
  const garments = [...new Set(pieces.map(p => p.name.split(" ").at(-1)!.toLowerCase()))];
  const makers = [...new Set(pieces.flatMap(p => p.maker.status === "unknown" || p.maker.name.startsWith("[") ? [] : [p.maker.name]))];
  const key = JSON.stringify({ garments, makers });
  const [found, setFound] = useState<{ articles: LookArticle[]; ok: boolean } | null>(null);
  useEffect(() => {
    let current = true;
    setFound(null);
    findLookArticles({ data: JSON.parse(key) }).then(r => { if (current) setFound(r); }).catch(() => { if (current) setFound({ articles: [], ok: false }); });
    return () => { current = false; };
  }, [key]);
  return <List items={(found?.articles ?? []).map(a => ({ key: a.url, kicker: `${a.publication} · ${month(a.published_at)} · Mentions ${a.mentions.join(", ")}`, title: a.title, href: a.url }))}
    status={!found ? "Looking through our articles…" : !found.ok ? "We couldn’t open the article collection just now." : !found.articles.length ? "No articles about this look yet." : undefined} />;
}

export function LookResult({ pieces: read, example, onAgain }: { pieces: LookPiece[]; example: boolean; onAgain: () => void }) {
  const [pieces, setPieces] = useState(read);
  const top = useRef<HTMLDivElement>(null);
  // The panel has just closed over the page, so take the reader to the answer.
  useEffect(() => { const el = top.current; const id = requestAnimationFrame(() => { el?.focus({ preventScroll: true }); el?.scrollIntoView?.({ block: "start" }); }); return () => cancelAnimationFrame(id); }, []);
  return <div ref={top} tabIndex={-1} className="sd-results sd-seen" aria-label={example ? "An example photo result" : "The look in your photo"} role="region">
    <div className="sd-seen-head"><DeskHead name={example ? "An example" : "Your photo"} /><Button variant="deskLink" size="none" onClick={onAgain}>{example ? "Try your own photo" : "Try another photo"} <ArrowRight aria-hidden /></Button></div>
    {example && <p className="sd-note">A made-up look, to show what a photo gets. [Designer] marks where a real name would go.</p>}
    <ul className="sd-hung-pieces">{pieces.map((p, i) => <Piece key={i} piece={p} at={i} onFix={fixed => setPieces(all => all.map((old, n) => n === i ? fixed : old))} />)}</ul>
    <Sound pieces={pieces} />
    <Reading pieces={pieces} />
  </div>;
}

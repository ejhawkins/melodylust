// "Style my list": the usual Stylust search, run for every artist the reader typed, laid out as a stylist's checklist. Ticking a
// piece saves it to the Want List and hangs it on the rail. No photographs: the pieces are set in type, each with its source.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { searchTrackedEditorialEvidence } from "@/lib/melodylust.functions";
import { scoutArtistArticles } from "@/lib/scout.functions";
import { askFor, checklist, heardIn, onRail, type Ask, type ChecklistPiece, type Department, type Pull } from "@/lib/stylist-checklist";
import { pieceWord, railFace } from "@/lib/stylust-desk";
import { plainWardrobe } from "@/lib/wardrobe";
import { openWardrobe } from "@/lib/wardrobe.functions";
import { addWish, removeWish, useWishlist } from "@/lib/wishlist";
import { MAGAZINES } from "./DeskLoading";
import { OutfitRail } from "./DeskType";

const AT_ONCE = 3, SHOWN = 4;
const two = (n: number) => String(n).padStart(2, "0");

/** One artist, searched the way Stylust searches: our own articles by keyword, then the magazines, then the AI's reading. */
async function pullArtist({ artist, songs }: Ask, tell: (news: Partial<Pull>) => void) {
  tell({ step: "searching" });
  const [ours, found] = await Promise.all([
    Promise.all([artist, ...songs.map(song => `${song} by ${artist}`)].map(query =>
      searchTrackedEditorialEvidence({ data: { query } }).then(r => r.articles).catch(() => []))).then(lists => lists.flat()),
    scoutArtistArticles({ data: { name: artist } }).catch(() => ({ status: "unavailable" as const, articles: [] })),
  ]);
  const articles = [...ours, ...found.articles].filter((a, i, all) => all.findIndex(b => b.url === a.url) === i);
  tell({ step: "reading", trouble: found.status === "ok" ? null : found.status === "rate_limited" ? "limited" : "unavailable" });
  const read = articles.length
    ? await openWardrobe({ data: { artist, urls: [...new Set(ours.map(a => a.url))].slice(0, 40), found: found.articles.length > 0 } }).then(r => r.pieces).catch(() => []) : [];
  tell({ step: "done", pieces: read.length ? read : plainWardrobe(articles, artist), heard: heardIn(articles, songs) });
}

export function useChecklist() {
  const [pulls, setPulls] = useState<Pull[]>([]);
  const run = useRef(0);
  useEffect(() => () => { run.current++; }, []);
  const style = (rows: readonly { artist: string; song: string }[]) => {
    const asks = askFor(rows), mine = ++run.current; // a newer press replaces this one's answers
    setPulls(asks.map(ask => ({ ...ask, step: "waiting", trouble: null, pieces: [], heard: {} })));
    let next = 0;
    const work = async (): Promise<void> => {
      for (let at = next++; at < asks.length && run.current === mine; at = next++) {
        const tell = (news: Partial<Pull>) => { if (run.current === mine) setPulls(all => all.map((p, i) => i === at ? { ...p, ...news } : p)); };
        await pullArtist(asks[at]!, tell).catch(() => tell({ step: "done", trouble: "unavailable" }));
      }
    };
    for (let i = 0; i < AT_ONCE; i++) void work();
  };
  return { pulls, style, working: pulls.some(p => p.step !== "done") };
}

/** How one artist's search is going, for their line on the playlist. */
export function pullNote(pull: Pull | undefined) {
  if (!pull) return "";
  if (pull.step === "waiting") return "Next in line";
  if (pull.step === "searching") return "Searching the magazines…";
  if (pull.step === "reading") return "Picking out the clothes…";
  const count = pull.pieces.length ? `${pull.pieces.length} ${pull.pieces.length === 1 ? "piece" : "pieces"}` : "No pieces found";
  return pull.trouble === "limited" ? `${count}. Hourly search limit reached: try again later for more` : pull.trouble ? `${count}. The magazine search is unavailable` : count;
}

function Line({ piece, at, ticked, onTick }: { piece: ChecklistPiece; at: number; ticked: boolean; onTick: () => void }) {
  const { word, kind } = pieceWord(piece.name);
  return <li>
    <label>
      <input type="checkbox" checked={ticked} onChange={onTick} aria-label={`${piece.wish}, ${piece.artist}`} />
      <span className="want-check-name" aria-hidden="true">{kind && <i>{kind}</i>} <b data-face={railFace(at)}>{word}</b></span>
    </label>
    <div>
      {piece.designer && <strong>{piece.designer}</strong>}
      {piece.detail !== piece.name && <p>{piece.detail}</p>}
      <small>{piece.artist}{piece.song && `, “${piece.song}”`} <a href={piece.source.url} target="_blank" rel="noopener noreferrer">{piece.source.publication}<ArrowUpRight aria-hidden="true" /><span className="sr-only">: read about the {piece.name}</span></a></small>
    </div>
  </li>;
}

function Rack({ department: { category, pieces }, isTicked, onTick }: { department: Department; isTicked: (p: ChecklistPiece) => boolean; onTick: (p: ChecklistPiece) => void }) {
  const [all, setAll] = useState(false);
  return <section aria-label={category}>
    <h5>{category} <span>{two(pieces.filter(isTicked).length)} / {two(pieces.length)}</span></h5>
    <ul>{(all ? pieces : pieces.slice(0, SHOWN)).map((p, i) => <Line key={`${p.artist}|${p.wish}|${p.source.url}|${p.detail}`} piece={p} at={i} ticked={isTicked(p)} onTick={() => onTick(p)} />)}</ul>
    {pieces.length > SHOWN && <Button variant="deskLink" size="none" className="want-check-more" aria-expanded={all} onClick={() => setAll(a => !a)}>{all ? "Show fewer" : `${pieces.length - SHOWN} more in ${category}`}</Button>}
  </section>;
}

/** The sheet before anything is on it, and while the first pieces are being found. */
function BlankSheet({ busy }: { busy: boolean }) {
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    if (!busy || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setTurn(n => n + 1), 2600);
    return () => clearInterval(timer);
  }, [busy]);
  const words = busy ? MAGAZINES[turn % MAGAZINES.length]! : ["Coat", "Dress", "Boots", "Belt"];
  return <div className="want-check-blank" data-busy={busy} aria-hidden="true">
    <OutfitRail key={words.join()} pieces={words.map(name => ({ name, detail: "" }))} />
    <div className="want-check-racks">{["Outerwear", "Dresses", "Shoes", "Accessories"].map(category => <section key={category}>
      <h5>{category}</h5><ul>{[0, 1].map(i => <li key={i}><i /><span /></li>)}</ul>
    </section>)}</div>
  </div>;
}

/** `playlist` is the reader's own list of songs, beside the clothes, with how each artist's search went. A page that already
 *  shows the songs passes null, and the searches are listed under the heading instead. */
export function StylistChecklist({ pulls, working, playlist }: { pulls: readonly Pull[]; working: boolean; playlist: ReactNode }) {
  const saved = useWishlist();
  const sheet = checklist(pulls), pieces = sheet.flatMap(d => d.pieces);
  const from = (p: ChecklistPiece) => `Stylust: ${p.artist}`;
  const wishFor = (p: ChecklistPiece) => saved.find(w => w.kind === "piece" && w.name === p.wish && w.from === from(p));
  const isTicked = (p: ChecklistPiece) => !!wishFor(p);
  const tick = (p: ChecklistPiece) => {
    const wish = wishFor(p);
    if (wish) removeWish(wish.id);
    else addWish({ kind: "piece", name: p.wish, detail: p.designer ? `${p.designer}. ${p.detail}` : p.detail, link: p.source.url, note: "", from: from(p) });
  };
  const rail = onRail(sheet, isTicked), ticked = pieces.filter(isTicked).length;
  const names = pulls.map(p => p.artist), who = new Intl.ListFormat("en", { type: "conjunction" }).format(names);
  const done = pulls.length > 0 && !working;
  return <div className="want-check">
    <header>
      <h4 aria-label="Stylist’s checklist"><span aria-hidden="true"><i>Stylist’s</i> <b>Check</b><b data-face="xxx">list</b></span></h4>
      <p role="status">{!pulls.length ? playlist ? "Add the artists and songs you like, then press Style my list." : "Save the songs you like, then press Style my list."
        : working ? `Going through the racks for ${who}. About 20 seconds for an artist nobody has searched yet.`
        : pieces.length ? `Pulled for ${who}. Tick a piece to hang it on the rail and save it to your Want List.`
        : `Nothing in the coverage describes what ${who} wore yet. Try another artist.`}</p>
      {!playlist && pulls.length > 0 && <ul className="want-check-asks">{pulls.map(p => <li key={p.artist}><b>{p.artist}</b> {pullNote(p)}</li>)}</ul>}
    </header>
    <div className="want-check-grid" data-alone={!playlist || undefined}>
      <div>
        {pieces.length > 0 ? <>
          <OutfitRail key={rail.map(p => p.wish).join("|")} pieces={rail} />
          <p className="want-check-count"><mark data-on={ticked > 0}>{two(ticked)}</mark> of {two(pieces.length)} ticked</p>
          <div className="want-check-racks">{sheet.map(d => <Rack key={d.category} department={d} isTicked={isTicked} onTick={tick} />)}</div>
          {done && <p className="want-check-note">As the articles describe them. Not shop listings.</p>}
        </> : !done && <BlankSheet busy={working} />}
      </div>
      {playlist}
    </div>
  </div>;
}

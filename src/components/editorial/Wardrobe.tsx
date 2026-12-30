// Stylust's wardrobe: what the articles describe, on shelves the reader can browse by department. It fills in as the search
// goes: the garment words we know at once, then the AI's fuller reading, then whatever the publication search turns up.
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { useScoutedArticles } from "@/components/ScoutedArticles";
import { Button } from "@/components/ui/button";
import type { EvidenceDocument } from "@/lib/melodylust-evidence";
import { departments, plainWardrobe, type Category, type WardrobePiece, type WardrobeResponse } from "@/lib/wardrobe";
import { openWardrobe } from "@/lib/wardrobe.functions";
import { OutfitRail, PieceType } from "./DeskType";
import type { DeskStep } from "./DeskLoading";
import { WantButton } from "./StylustDesk";

const SHOWN = 60;

export function useWardrobe(name: string, artist: boolean, articles: readonly EvidenceDocument[]) {
  const scouted = useScoutedArticles(artist ? name : null);
  const [answer, setAnswer] = useState<WardrobeResponse | null>(null);
  const [answered, setAnswered] = useState("");
  const urls = articles.map(a => a.url).join("\n");
  const found = scouted.status === "ok" && scouted.articles.length > 0;
  const looking = artist && scouted.status === "loading";
  // Worked out from the question rather than switched on later, so "nothing found" never flashes between two steps.
  const question = [name, artist, urls, found].join("|"), reading = answered !== question;
  useEffect(() => {
    let current = true; // a newer search replaces this one's answer
    openWardrobe({ data: { artist: artist ? name : null, urls: urls ? urls.split("\n").slice(0, 40) : [], found } })
      // A later, emptier answer never clears the shelves.
      .then(next => { if (current) setAnswer(before => next.pieces.length || !before ? next : before); })
      .catch(() => {}).finally(() => { if (current) setAnswered(question); });
    return () => { current = false; };
  }, [question]);
  const plain = useMemo(() => plainWardrobe([...articles, ...scouted.articles.filter(a => !articles.some(b => b.url === a.url))], artist ? name : null), [articles, scouted.articles, artist, name]);
  const theirs = answer?.pieces.length ? answer.pieces : plain;
  return {
    pieces: theirs, read: !!answer?.pieces.length,
    step: looking ? "searching" as const : reading ? "reading" as const : null,
  };
}

function Card({ piece, at, name }: { piece: WardrobePiece; at: number; name: string }) {
  const { source, designer, detail } = piece;
  return <li>
    <PieceType name={piece.name} tone={at} no={String(at + 1).padStart(2, "0")} />
    <h5><a href={source.url} target="_blank" rel="noopener noreferrer">{piece.name}<ArrowUpRight aria-hidden /><span className="sr-only">: read it in {source.publication}</span></a></h5>
    <p>{designer && <b>{designer}</b>}{detail !== piece.name && detail}<small>{source.publication}</small></p>
    <WantButton item={{ kind: "piece", name: piece.name, detail: designer ? `${designer}. ${detail}` : detail, link: source.url, note: "", from: `Stylust: ${name}` }} />
  </li>;
}

/** The shelves, and the rail beside them showing the first few pieces of whichever is open. */
export function Wardrobe({ name, pieces, read, step, onNext }: { name: string; pieces: WardrobePiece[]; read: boolean; step: DeskStep | null; onNext?: (() => void) | undefined }) {
  const [picked, setPicked] = useState<Category | null>(null);
  const shelves = departments(pieces);
  const open = shelves.some(s => s.category === picked) ? picked : null; // a shelf can empty when a fuller answer arrives
  const shown = (open ? pieces.filter(p => p.category === open) : pieces).slice(0, SHOWN), rail = shown.slice(0, 4);
  return <div className="sd-look">
    <section className="sd-idea" aria-label={`Outfit ideas for ${name}`}>
      <OutfitRail key={rail.map(p => p.name).join("|")} pieces={rail} />
      <p className="sd-kicker"><mark>{String(shown.length).padStart(2, "0")}</mark> / {open ?? "From the articles"}</p>
      <h4 className="sd-title">As the articles tell it</h4>
      <div className="sd-foot"><p>Pieces as reported, not a complete outfit.</p>{onNext && <Button variant="deskLink" size="none" onClick={onNext}>Next idea <ArrowRight aria-hidden /></Button>}</div>
    </section>
    <section className="sd-shop" aria-label="Pieces from the articles">
      <h4 className="sd-kicker"><b>Pieces from the articles</b></h4>
      <div className="sd-chips sd-shelves" role="group" aria-label="Show one kind of piece">
        <Button variant="deskChip" size="none" aria-pressed={!open} onClick={() => setPicked(null)}>All <small>{pieces.length}</small></Button>
        {shelves.map(({ category, count }) => <Button key={category} variant="deskChip" size="none" aria-pressed={open === category} onClick={() => setPicked(category)}>{category} <small>{count}</small></Button>)}
      </div>
      <ul key={open ?? "all"} tabIndex={0} aria-label={`${open ?? "All pieces"}: list`}>{shown.map((p, i) => <Card key={`${p.source.url}|${p.name}|${p.wornBy}|${p.detail}`} piece={p} at={i} name={name} />)}</ul>
      <p className="sd-note" role="status">{step === "searching" ? "Searching magazines for more pieces…" : step === "reading" ? "Reading the articles for pieces…" : `${read ? "Read from the articles by AI." : "Described from the coverage."} Not shop listings.`}</p>
    </section>
  </div>;
}

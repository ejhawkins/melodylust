// The research desk's results: the look, its pieces in words, the reading list and the sound it came from. No shop is asked:
// the pieces are described from the articles, or by the AI stylist when the reader wants one.
import { useEffect, useState, type ReactNode } from "react";
import { ArrowRight, ArrowUpRight, Check, LoaderCircle, Plus, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useArtistIdeas } from "@/components/AIArtistStyle";
import { useScoutedArticles } from "@/components/ScoutedArticles";
import { stories, type Story } from "@/data/home";
import { SCOUT_DOMAINS } from "@/lib/article-scout";
import type { ArtistPortrait } from "@/lib/artist-portrait";
import { lookupArtistPortrait } from "@/lib/artist-portrait.functions";
import type { RankedArtistLook } from "@/lib/artist-style";
import type { EvidenceDocument } from "@/lib/melodylust-evidence";
import type { StyleProfile } from "@/lib/style-profile";
import { ideasFromAI, ideasFromLooks, STARTER, type DeskIdea, type DeskPiece } from "@/lib/stylust-desk";
import { addWish, removeWish, useWishlist, type WishItem } from "@/lib/wishlist";
import { OutfitRail, PieceType } from "./DeskType";
import { DeskLoading } from "./DeskLoading";
import { useWardrobe, Wardrobe } from "./Wardrobe";

const two = (n: number) => String(n).padStart(2, "0");
export const month = (date: string) => new Date(`${date.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en", { month: "short", year: "numeric", timeZone: "UTC" });

export const DeskHead = ({ name }: { name: string }) => <h3 className="sd-kicker sd-research">Research / <b>{name}</b></h3>;

/** Saves a piece, and says so in lime; a second press takes it back off the list. */
export function WantButton({ item, variant = "deskWant" }: { item: Omit<WishItem, "id">; variant?: "deskWant" | "deskLink" }) {
  const saved = useWishlist().find(w => w.kind === item.kind && w.name === item.name && w.from === item.from);
  return <Button variant={variant} size="none" aria-pressed={!!saved} aria-label={saved ? `${item.name}: saved. Remove from Want List` : `Add ${item.name} to Want List`}
    onClick={() => { if (saved) removeWish(saved.id); else addWish(item); }}>
    {saved ? <><i className="sd-tick"><Check aria-hidden /></i>Saved</> : <><Plus aria-hidden />Want List</>}
  </Button>;
}

/** The pieces of an outfit idea, each a square of moving type with its description. */
function DeskPieces({ pieces, from }: { pieces: readonly DeskPiece[]; from: string }) {
  return <section className="sd-shop" aria-label="The pieces">
    <h4 className="sd-kicker"><b>The pieces</b></h4>
    <ul tabIndex={0} aria-label="The pieces: list">{pieces.map((p, i) => <li key={p.name}>
      <PieceType name={p.name} tone={i} no={two(i + 1)} />
      <h5>{p.name}</h5>
      <p>{p.detail}</p>
      <WantButton item={{ kind: "piece", name: p.name, detail: p.detail, link: "", note: "", from }} />
    </li>)}</ul>
  </section>;
}

function Look({ idea, at, count, onNext, label, children }: { idea: DeskIdea; at: number; count: number; onNext?: () => void; label: string; children: ReactNode }) {
  return <div className="sd-look">
    <section className="sd-idea" aria-label={label} aria-live="polite">
      <OutfitRail key={idea.id} pieces={idea.pieces} />
      <p className="sd-kicker"><mark>{two(at + 1)}</mark> / {idea.label}</p>
      <h4 className="sd-title">{idea.title}</h4>
      {idea.why && <p className="sd-why">{idea.why}</p>}
      {idea.quote && <blockquote className="sd-why">“{idea.quote.text}” <a href={idea.quote.url} target="_blank" rel="noopener noreferrer">{idea.quote.title}</a></blockquote>}
      <div className="sd-foot"><p>{idea.caveat}</p>{count > 1 && <Button variant="deskLink" size="none" onClick={onNext}>Next idea <ArrowRight aria-hidden /></Button>}</div>
      {(idea.why || idea.reasons) && <details className="sd-more">
        <summary>The pieces, and why</summary>
        <ul>{idea.pieces.map(p => <li key={p.name}><b>{p.name}</b> {p.detail}</li>)}</ul>
        {idea.inspiration && <p>Drawn from {idea.inspiration.publication}’s coverage, not yet checked by an editor: <a href={idea.inspiration.url} target="_blank" rel="noopener noreferrer">{idea.inspiration.title}</a></p>}
        {idea.reasons && <ul>{idea.reasons.map((r, i) => <li key={i}>{r.text}</li>)}</ul>}
      </details>}
    </section>
    {children}
  </div>;
}

const NO_ANSWER = {
  not_configured: "The stylist isn’t connected on this server yet.",
  rate_limited: "The stylist has had a lot of requests this hour. Try again a little later.",
  unavailable: "The stylist couldn’t answer just now. Please try again.",
};

/** What a search gets: the wardrobe its articles describe, then rule-based outfits. The AI stylist only works when asked. */
export function ArtistDesk({ subject, looks = [], articles, profile, nothing }: {
  subject: { name: string; genres: string[]; artist: boolean }; looks?: readonly RankedArtistLook[]; articles: EvidenceDocument[]; profile: StyleProfile;
  /** What to say once the search has finished and found no pieces at all. */
  nothing?: ReactNode;
}) {
  const { name, artist } = subject;
  const [ask, setAsk] = useState(0); // how many times the reader has asked: each press is one request
  const [index, setIndex] = useState(0);
  const state = useArtistIdeas(subject, articles, profile, { ask, lookUp: artist });
  const styled = state.status === "ok" ? ideasFromAI(name, state.suggestions) : [];
  const wardrobe = useWardrobe(name, artist, articles);
  // The stylist's looks, then the wardrobe, then the rule-based outfits.
  const ideas: (DeskIdea | "wardrobe")[] = [...styled, ...(wardrobe.pieces.length ? ["wardrobe" as const] : []), ...ideasFromLooks(looks)];
  useEffect(() => setIndex(0), [styled.length]);
  const at = index % Math.max(1, ideas.length), idea = ideas[at];
  const working = state.status === "loading";
  const failed = state.status === "ok" ? (styled.length ? "" : NO_ANSWER.unavailable) : state.status === "idle" || state.status === "loading" ? "" : NO_ANSWER[state.status];
  return <>
    <section className="sd-stylist" aria-label="AI stylist" aria-busy={working}>
      <p role="status">{working ? (state.step === "reading" ? (artist ? "Looking up three songs and the latest coverage…" : "Reading the articles…") : "Putting three looks together…")
        : styled.length ? `${styled.length === 1 ? "One look" : `${styled.length} looks`} from the AI stylist, below.`
        : failed || `Want more? An AI stylist can read ${artist ? "the songs and coverage" : "the articles"} and put together three looks for ${name}.`}</p>
      {!styled.length && state.status !== "not_configured" && <Button variant="deskWant" size="none" disabled={working} onClick={() => setAsk(n => n + 1)}>
        {working ? <LoaderCircle className="motion-safe:animate-spin" aria-hidden /> : <Sparkles aria-hidden />}{working ? "Styling" : failed ? "Ask again" : "Ask the AI stylist"}
      </Button>}
    </section>
    {idea === "wardrobe" ? <Wardrobe name={name} {...wardrobe} onNext={ideas.length > 1 ? () => setIndex(at + 1) : undefined} />
      : !idea ? (wardrobe.step ? <DeskLoading name={name} step={wardrobe.step} magazines={artist} /> : nothing)
      : <Look idea={idea} at={at} count={ideas.length} onNext={() => setIndex(at + 1)} label={`Outfit ideas for ${name}`}>
      <DeskPieces key={idea.id} pieces={idea.pieces} from={`Stylust: ${name}`} />
    </Look>}
  </>;
}

export type Reading = { key: string; kicker: string; title: string; href?: string; onOpen?: () => void };
const SHOWN = 4;
export function List({ items, status, note }: { items: Reading[]; status?: string | undefined; note?: string | undefined }) {
  if (!items.length && !status) return null;
  const rows = (list: Reading[]) => <ul>{list.map(r => {
    const inside = <><span className="sd-kicker">{r.kicker}</span><span className="sd-read-title">{r.title}</span><ArrowRight aria-hidden /></>;
    return <li key={r.key}>{r.href ? <a href={r.href} target="_blank" rel="noopener noreferrer">{inside}</a> : <button type="button" onClick={r.onOpen}>{inside}</button>}</li>;
  })}</ul>;
  return <section className="sd-reading" aria-label="The reading list">
    <h4 className="sd-kicker">The reading list</h4>
    {rows(items.slice(0, SHOWN))}
    {items.length > SHOWN && <details className="sd-more"><summary>{items.length - SHOWN} more</summary>{rows(items.slice(SHOWN))}</details>}
    {status && <p role="status" className="sd-note">{status}</p>}
    {note && <p className="sd-note">{note}</p>}
  </section>;
}

/** Approved articles first, then the publication search's finds, which say they are still waiting for an editor. */
export function ReadingList({ articles, artist }: { articles: EvidenceDocument[]; artist: string | null }) {
  const found = useScoutedArticles(artist);
  const known = new Set(articles.map(a => a.url));
  const scouted = artist ? found.articles.filter(a => !known.has(a.url)) : [];
  const status = !artist ? undefined
    : found.status === "loading" ? `Searching ${SCOUT_DOMAINS.length} magazine sites for ${artist}…`
    : found.status === "rate_limited" ? "Too many new searches for now. Try again in a little while."
    : found.status === "unavailable" ? "The publication search is unavailable right now."
    : !articles.length && !scouted.length ? `No articles about ${artist} yet. The look above is a suggestion, not sourced.` : undefined;
  return <List status={status} items={[
    ...articles.map(a => ({ key: a.url, kicker: `${a.publication} · ${month(a.published_at)}`, title: a.title, href: a.url })),
    ...scouted.map(a => ({ key: a.url, kicker: `${a.publication} · Waiting for review`, title: a.title, href: a.url })),
  ]} note={scouted.length ? "Articles waiting for review were found by AI web search and aren’t used as evidence until an editor approves them." : undefined} />;
}

/** Whose sound it is, with their free-licence portrait when there is one, and a way to hear them. */
export function SoundReference({ name, artist }: { name: string; artist: boolean }) {
  const [portrait, setPortrait] = useState<ArtistPortrait | null>(null);
  useEffect(() => {
    let current = true;
    setPortrait(null);
    if (artist) lookupArtistPortrait({ data: { name } }).then(r => { if (current) setPortrait(r.portrait); }).catch(() => {});
    return () => { current = false; };
  }, [name, artist]);
  return <section className="sd-sound" aria-label="Sound reference">
    {portrait ? <img src={portrait.imageUrl} alt={`Portrait of ${portrait.name}`} width={88} height={88} loading="lazy" onError={() => setPortrait(null)} />
      : <span className="sd-initial" aria-hidden>{name[0]}</span>}
    <p><span className="sd-kicker">Sound reference</span><span className="sd-sound-name">{name}</span></p>
    <Button variant="deskLink" size="none" asChild><a href={`https://open.spotify.com/search/${encodeURIComponent(name)}`} target="_blank" rel="noopener noreferrer" aria-label={`Listen to ${name} on Spotify`}>Listen <ArrowRight aria-hidden /></a></Button>
    {portrait && <p className="sd-note">Photo: <a href={portrait.sourceUrl} target="_blank" rel="noopener noreferrer">{portrait.author}</a> / Wikimedia Commons, {portrait.licenseUrl ? <a href={portrait.licenseUrl} target="_blank" rel="noopener noreferrer license">{portrait.license}</a> : portrait.license}</p>}
  </section>;
}

/** Before the first search: one worked example, so the desk is never empty. Nothing here calls a search or an AI. */
export function StarterDesk({ onRead }: { onRead: (story: Story) => void }) {
  const { name, idea } = STARTER;
  const reading = STARTER.stories.flatMap(id => stories.find(s => s.id === id) ?? []);
  return <div className="sd-results">
    <DeskHead name={name} />
    <Look idea={idea} at={0} count={1} label={`An example look for ${name}`}>
      <DeskPieces pieces={idea.pieces.filter(p => /blazer|earrings/.test(p.name))} from={`Stylust: ${name}`} />
    </Look>
    <List items={reading.map(s => ({ key: String(s.id), kicker: `${s.category} · ${s.genre}`, title: s.title, onOpen: () => onRead(s) }))} />
    <SoundReference name={name} artist={false} />
  </div>;
}

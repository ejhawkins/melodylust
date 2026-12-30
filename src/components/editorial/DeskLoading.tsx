// What Stylust shows while it works: the rail fills with the magazines being searched, the steps say how far along it is, and
// empty cards hold the space the pieces will take. The drawing is hidden from screen readers, which get one line per step.
import { useEffect, useState } from "react";
import { Check, LoaderCircle } from "lucide-react";
import { SCOUT_DOMAINS } from "@/lib/article-scout";
import { OutfitRail } from "./DeskType";

export type DeskStep = "starting" | "searching" | "reading";
const STEPS: DeskStep[] = ["starting", "searching", "reading"];
const CLOTHES = [["Coat", "Boots", "Dress", "Belt"]];
/** Titles the live search really looks in (SCOUT_DOMAINS), four to a rail. */
export const MAGAZINES = [["Vogue", "Dazed", "Elle", "Nylon"], ["Bazaar", "Essence", "Esquire", "Complex"], ["Pitchfork", "Vogue", "Hypebeast", "Elle"]];

/** A line for screen readers. The region is on the page before its words are, or they would not be read out. */
function Announce({ text }: { text: string }) {
  const [said, setSaid] = useState("");
  useEffect(() => { const wait = setTimeout(() => setSaid(text), 100); return () => clearTimeout(wait); }, [text]);
  return <p role="status" className="sr-only">{said}</p>;
}

/** `magazines` is false for a song or genre, which only our own collection is searched for. */
export function DeskLoading({ name, step, magazines = true }: { name: string; step: DeskStep; magazines?: boolean }) {
  const [turn, setTurn] = useState(0);
  const rails = step === "searching" ? MAGAZINES : CLOTHES;
  useEffect(() => {
    if (step !== "searching" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setTurn(n => n + 1), 2600);
    return () => clearInterval(timer);
  }, [step]);
  const words = rails[turn % rails.length]!;
  const labels: Record<DeskStep, string> = {
    starting: `Looking up ${name}`, searching: `Searching ${SCOUT_DOMAINS.length} magazine sites`, reading: "Picking out the clothes",
  };
  const steps = STEPS.filter(s => magazines || s !== "searching"), now = steps.indexOf(step);
  return <>
    <Announce text={`${labels[step]}…`} />
    <div className="sd-look sd-wait" aria-hidden="true">
      <section className="sd-idea">
        <OutfitRail key={words.join()} pieces={words.map(word => ({ name: word, detail: "" }))} />
        <p className="sd-kicker">One moment</p>
        <h4 className="sd-title">Going through the racks</h4>
        <ol className="sd-steps">{steps.map((s, i) => <li key={s} data-now={i === now}>
          {i < now ? <Check /> : i === now ? <LoaderCircle className="motion-safe:animate-spin" /> : <i>{i + 1}</i>}{labels[s]}
        </li>)}</ol>
        {step === "searching" && <p className="sd-note">About 20 seconds for an artist nobody has searched yet. Quicker after that.</p>}
      </section>
      <section className="sd-shop">
        <p className="sd-kicker"><b>Pieces from the articles</b></p>
        <ul className="sd-ghosts" aria-busy="true" inert>{[0, 1, 2].map(i => <li key={i}><div /><h5 /><p /></li>)}</ul>
      </section>
    </div>
  </>;
}

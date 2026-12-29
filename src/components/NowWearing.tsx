import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

/** "Now wearing", the listening room's right panel: three front-row calls to action, headlines in light Juana and controls
 *  in Isidora. The runway report opens the room's Runway Report panel (the library on the left), Runway Radio opens /radio
 *  and the profile opens the Style profile in the feed.
 *  The player bar's Now wearing button still opens and closes this panel. */
export function NowWearing({ onProfile, onReport }: { onProfile: () => void; onReport: () => void }) {
  return (
    <aside className="ls-panel ls-right ls-wear" id="now-wearing" aria-label="Now wearing">
      <p className="ls-wear-kicker">Your front-row pass</p>

      <section className="ls-wear-cta" aria-labelledby="ls-wear-report">
        <span className="ls-wear-num">01 · The runway report</span>
        <h2 id="ls-wear-report" className="ls-wear-title"><span>Hear what</span> <span>played.</span></h2>
        <p className="ls-wear-copy">The season's shows, read for the sound behind the clothes. A zine worth keeping.</p>
        <Button variant="listenSolid" size="bar" className="ls-wear-btn" aria-controls="ls-runway-report" onClick={onReport}>Read the report</Button>
      </section>

      <section className="ls-wear-cta" aria-labelledby="ls-wear-radio">
        <span className="ls-wear-num">02 · Runway Radio</span>
        <h2 id="ls-wear-radio" className="ls-wear-title">Tune in.</h2>
        <p className="ls-wear-copy">Stations from Mod to Grunge, each one playing in the uniform its scene wore.</p>
        <Button asChild variant="listenBlack" size="bar" className="ls-wear-btn"><Link to="/radio">Listen to Runway Radio</Link></Button>
      </section>

      <section className="ls-wear-cta" aria-labelledby="ls-wear-profile">
        <span className="ls-wear-num">03 · Your style profile</span>
        <h2 id="ls-wear-profile" className="ls-wear-title"><span>Your sound.</span> <span>Your cut.</span> <span>Your editor’s picks.</span></h2>
        <p className="ls-wear-copy">Tell us what you play and what you wear. The looks come back cut to you.</p>
        <Button variant="listenBlack" size="bar" className="ls-wear-btn" onClick={onProfile}>Build my profile</Button>
      </section>
    </aside>
  );
}

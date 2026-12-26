import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Story } from '@/data/home';
import { profileSelectionCount, type StyleProfile } from '@/lib/style-profile';
import { ActHead } from './editorial/EditorialActs';
import { StarterDesk } from './editorial/StylustDesk';
import { MelodyLustEvidence } from './MelodyLustEvidence';

/** Stylust, the research desk: search an artist, song or genre and get a look, the pieces to shop, reading and the sound. */
export function StyleSearch({ profile, onEditProfile, onRead }: { profile: StyleProfile; onEditProfile: () => void; onRead: (story: Story) => void }) {
  const chosen = profileSelectionCount(profile);
  return <section id="search" className="stylus" aria-label="Stylust — the music and fashion evidence search engine">
    <ActHead number="04" kicker="The research desk" id="stylus-title">Dress for what you listen to</ActHead>
    <div className="sd-mast"><h3 className="stylus-heading">Stylust</h3></div>
    <div className="sd-under">
      <p className="sd-profile"><span>Your style profile{chosen > 0 && ` · ${chosen}`}</span><Button variant="deskLink" size="none" onClick={onEditProfile}>{chosen ? 'Edit' : 'Take the quiz'} <ArrowRight aria-hidden="true" /></Button></p>
      <p className="sd-sub">Music references. Outfit ideas. Pieces worth saving.</p>
    </div>
    <MelodyLustEvidence profile={profile} starter={<StarterDesk onRead={onRead} />} />
    <p className="sd-note sd-disclaimer">Melody Lust is independent and not affiliated with any of these brands. For inspiration only.</p>
  </section>;
}

import type { CSSProperties, ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { cn } from '@/lib/utils';

export type SpineSection = 'runway-songs' | 'radio';

/** How many letters a line has to hold, and over how many lines, for the type sizes styles.css works out ("Runway Songs and
 *  Radio in Juana"). */
export const letters = (n: number, lines = 1) => ({ '--n': n, '--w': lines }) as CSSProperties;

/** Hairline between the panel's cells. */
export const rule = 'border-stylus-paper/20';
// Four columns for the cells, and on Runway Songs a fifth down the right for the show notes.
const COLUMNS: Record<SpineSection, string> = {
  'runway-songs': 'xl:grid-cols-[372px_92px_85px_minmax(0,1fr)_140px]',
  radio: 'xl:grid-cols-[372px_92px_85px_minmax(0,1fr)]',
};

/**
 * The listening room: a sheet of /home's paper, ruled in hairlines, with the site's logo as the way home and the wordmark on top. On desktop it is a fixed grid
 * that pages place their cells into; below it every cell stacks, with a way to Runway Songs along the foot.
 */
export function SpinePage({ active, children }: { active: SpineSection; children: ReactNode }) {
  return <div className="spine-page min-h-dvh bg-stylus-ground px-3 pb-3 pt-2 font-grotesk text-stylus-paper xl:pb-[84px] xl:pt-5">
    <header className="mx-auto mb-3 flex max-w-[480px] xl:mb-[72px] xl:max-w-[1256px]">
      <a href="/home" className="spine-home" aria-label="Melodylust, back to the home page"><ArrowLeft strokeWidth={1.4} aria-hidden="true" /><span>MELODYLUST</span></a>
    </header>
    <main className={cn('relative mx-auto flex min-h-[calc(100dvh-76px)] max-w-[480px] flex-col bg-stylus-ink xl:grid xl:h-[956px] xl:min-h-0 xl:w-full xl:max-w-[1256px] xl:grid-rows-[168px_138px_130px_minmax(0,1fr)]', COLUMNS[active])}>
      <div className={cn('flex h-24 shrink-0 items-center justify-center border-b xl:col-[1/-1] xl:row-[1] xl:h-auto', rule)}>
        <Wordmark linked={active !== 'runway-songs'} />
      </div>
      {children}
      <nav aria-label="Sections" className={cn('grid h-[72px] shrink-0 border-t xl:hidden', rule)}>
        <a href="/runway-songs" aria-current={active === 'runway-songs' ? 'page' : undefined}
          className="group flex items-center justify-center whitespace-nowrap text-stylus-paper focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-stylus-paper">
          <span className="spine-label transition-opacity duration-200 group-hover:opacity-70">Runway Songs</span>
        </a>
      </nav>
    </main>
  </div>;
}

/** Tight-tracked and centred in its box; on desktop it's set at 265px and lifted 105px so it rises out of the panel.
 *  Away from Runway Songs it is the way back there. */
function Wordmark({ linked }: { linked: boolean }) {
  return <h1 className="spine-word m-0 whitespace-nowrap font-editorial text-[clamp(40px,14.5vw,64px)] font-normal leading-[0.8] tracking-[-0.1945em] xl:-mt-[105px] xl:text-[265px] xl:tracking-[-44px]">
    {linked ? <a href="/runway-songs" className="focus-visible:outline-2 focus-visible:outline-stylus-paper">Runway Songs</a> : 'Runway Songs'}
  </h1>;
}

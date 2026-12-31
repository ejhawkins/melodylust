import { useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Check, Pause, Play, Plus, Repeat, Shuffle, SkipBack, SkipForward } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DesignerPortrait } from '@/components/DesignerPortrait';
import { LookPosters } from '@/components/LookPosters';
import { ShowTicker } from '@/components/ShowTicker';
import { letters, rule, SpinePage } from '@/components/SpinePage';
import { resolveSampler } from '@/lib/runway-sampler';
import { useSamplerEdits } from '@/lib/runway-sampler-store';
import { withArchive } from '@/lib/runway-archive';
import { CATEGORY_LABELS, clock, hiddenTracks, nextIndex, previousIndex, RESTART_AFTER_MS, runwaySongs, titleStep, type RunwaySong } from '@/lib/runway-songs';
import { useRunwayWants } from '@/lib/runway-songs-store';
import { showKey, type ShowNotes } from '@/lib/show-notes';
import { useSpotifyEmbed } from '@/lib/spotify-embed';
import { useSilentMode } from '@/lib/silent-mode';
import { cn } from '@/lib/utils';

const eyebrow = 'text-[11px] font-medium tracking-[0.2em] text-ink-muted xl:text-xs';
const pill = 'inline-flex h-[22px] items-center rounded-full border border-stylus-paper px-[9px] text-[10px] font-semibold uppercase tracking-[0.16em] xl:h-6 xl:px-2.5';
const icon = 'relative size-11 p-0 [&_svg]:size-[22px] xl:[&_svg]:size-6';
// One class per TITLE_STEPS entry: mobile size, then desktop. The steps are measured in a wider face, so light Juana sets a
// tenth larger in the same room.
const titleSizes = ['text-[54px] xl:text-[92px]', 'text-[45px] xl:text-[76px]', 'text-[38px] xl:text-[62px]', 'text-[31px] xl:text-[52px]'];
const words = (text: string) => text.split(/\s+/).filter(Boolean);
const longestWord = (text: string) => Math.max(1, ...words(text).map(word => [...word].length));
// Five looks fill the strip edge to edge; the copy behind them only shows while it runs.
const looks = Array.from({ length: 5 }, (_, index) => `LOOK ${String(index + 1).padStart(2, '0')}`);
const lookCard = 'flex size-full flex-col items-center justify-end gap-1 rounded-[10px] bg-stylus-paper/10 pb-2 text-[10px] font-medium tracking-[0.16em] text-stylus-paper/70';
// Small type with a finger-sized area around it.
const listAction = 'relative underline underline-offset-4 before:absolute before:-inset-x-3 before:-bottom-4 before:-top-2.5 hover:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-stylus-paper';
const noLooks: ReadonlySet<string> = new Set();
const noArchive: RunwaySong[] = [];
const noNotes: Record<string, ShowNotes> = {};
const manifesto = [
  'Every styling app solves the same problem: what should I buy. They measure you, match you, optimize you, and hand back a grid of products with nothing behind it. Nothing you’d save. Nothing you’d feel. Just fit.',
  'Music has been fashion’s muse for sixty years – every subculture worth naming got its uniform from a sound. Melody Lust puts that back in the machine. We start with what you listen to, because it’s the only data about you that’s actually about you.',
];

/** Runway Songs: the sampler's sourced show soundtracks and the archive's, one at a time, played through Spotify, with AI notes on each show. */
export function RunwaySongs({ archive = noArchive, showNotes = noNotes }: { archive?: RunwaySong[]; showNotes?: Record<string, ShowNotes> }) {
  const [edits] = useSamplerEdits();
  const songs = useMemo(() => {
    const rows = resolveSampler(edits);
    return withArchive(runwaySongs(rows), archive, hiddenTracks(rows));
  }, [edits, archive]);
  const [index, setIndex] = useState(0);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const { wanted, said, toggle: toggleWant, looksOf, toggleLook } = useRunwayWants(songs);
  const current = Math.min(index, Math.max(songs.length - 1, 0));
  const song = songs[current] ?? null;
  const silent = useSilentMode();
  const embed = useSpotifyEmbed(silent ? null : song?.spotifyUri ?? null, () => {
    if (repeat) embed.restart(true);
    else setIndex(nextIndex(current, songs.length, shuffle));
  });
  const { paused, positionMs, durationMs, stalled, failed } = embed.playback;
  const progress = `${durationMs ? Math.min(positionMs / durationMs, 1) * 100 : 0}%`;
  const keyLooks = song ? showNotes[showKey(song)]?.silhouettes ?? [] : [];
  const isWanted = song ? wanted.has(song.id) : false;
  const wantedLooks = song ? looksOf(song) : noLooks;
  const wantButton = useRef<HTMLButtonElement>(null);
  const news = said?.song === song?.id ? said : null;

  const togglePlay = () => {
    if (silent && song) { window.open(song.spotifyUrl, '_blank', 'noopener,noreferrer'); return; }
    if (!embed.toggle() && failed && song) window.open(song.spotifyUrl, '_blank', 'noopener,noreferrer');
  };
  const previous = () => {
    if (positionMs > RESTART_AFTER_MS) embed.restart();
    else setIndex(previousIndex(current, songs.length));
  };

  if (!song) return <SpinePage active="runway-songs">
    <section aria-label="Now playing" className="flex flex-1 flex-col justify-center gap-4 px-4 py-10 xl:col-[1/5] xl:row-[2/-1] xl:px-8">
      <h2 className="rs-type text-[44px] leading-none xl:text-[76px]">Nothing to play</h2>
      <p className="max-w-md text-base">Every sourced track is hidden in your running order. <a href="/runway-sampler" className="underline underline-offset-2 hover:opacity-70">Show them in the Runway Sound Sampler</a>.</p>
    </section>
  </SpinePage>;

  return <SpinePage active="runway-songs">
    <div className={cn('flex h-[66px] shrink-0 items-end border-b px-[14px] pb-2.5 xl:col-[1/5] xl:row-[2] xl:h-auto xl:items-center xl:pb-0 xl:pl-[30px] xl:pr-5', rule)}>
      <h2 className="rs-type rs-season whitespace-nowrap leading-none" style={letters([...song.season].length)}>{song.season}</h2>
    </div>

    {/* The key looks from the show's AI notes, in type. A show with Tagwalk links keeps those instead, and one with neither
        keeps the empty frames. */}
    {keyLooks.length > 0 && song.looks.length === 0 ? <section aria-label="Key looks" className={cn('lk-strip relative hidden border-b xl:col-[1/4] xl:row-[3] xl:block', rule)}>
      <LookPosters key={song.id} looks={keyLooks} wanted={wantedLooks} onWant={look => toggleLook(song, look)} />
    </section> : <section aria-label="Runway looks" className={cn('runway-looks relative hidden border-b xl:col-[1/4] xl:row-[3] xl:block', rule)}>
      <ul className="runway-looks-track absolute left-[26px] top-2.5 m-0 flex list-none p-0">
        {[...looks, ...looks].map((look, position) => {
          const copy = position >= looks.length;
          const href = song.looks[position % looks.length];
          return <li key={position} aria-hidden={copy || undefined} className="runway-look relative mr-[22px] h-[107px] w-[82px] shrink-0">
            {href
              ? <a href={href} target="_blank" rel="noopener noreferrer" tabIndex={copy ? -1 : undefined} className={cn(lookCard, 'hover:text-stylus-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stylus-paper')}>
                <ArrowUpRight className="size-3.5" aria-hidden="true" />{look}<span className="sr-only"> of {song.house} {song.season} {song.year} on Tagwalk</span>
              </a>
              : <div className={lookCard}>{look}</div>}
          </li>;
        })}
      </ul>
    </section>}

    <div className={cn('flex h-[60px] shrink-0 items-center justify-end border-b px-[14px] xl:col-[4] xl:row-[3] xl:h-auto xl:border-l xl:px-5', rule)}>
      <p className="rs-type whitespace-nowrap pt-[0.06em] text-[48px] leading-none xl:text-[110px]">{song.year}’</p>
    </div>

    <div className="flex shrink-0 flex-col xl:col-[1/3] xl:row-[4]">
      <div className={cn('flex h-[140px] items-start justify-between gap-3 border-b px-[14px] py-4 xl:h-[127px] xl:px-8 xl:pb-0 xl:pt-[22px]', rule)}>
        <h3 className="rs-type rs-house uppercase leading-[0.94]" style={letters(longestWord(song.house), Math.max(1, words(song.house).length))}>{song.house}</h3>
        <DesignerPortrait key={song.id} designers={song.designers} house={song.house} genre={song.category}
          className="size-[108px] shrink-0 xl:absolute xl:left-[340px] xl:top-[412px] xl:z-10 xl:size-[164px]" />
      </div>
      <section aria-label="About Melody Lust" className={cn('hidden flex-col gap-3.5 border-b pb-[18px] pl-[27px] pr-8 pt-11 xl:flex', rule)}>
        {manifesto.map(paragraph => <p key={paragraph} className="text-[15px] font-medium leading-[1.4]">{paragraph}</p>)}
      </section>
    </div>

    <section aria-label="Now playing" className="relative flex flex-1 flex-col px-4 pb-4 pt-5 xl:col-[3/5] xl:row-[4] xl:pb-0 xl:pl-[55px] xl:pr-14 xl:pt-[62px]">
      <span aria-hidden="true" className="absolute bottom-2.5 left-0 top-[150px] hidden w-px bg-stylus-paper/20 xl:block" />
      <div className="flex h-[22px] items-center justify-between xl:h-6">
        <p className={eyebrow}>NOW PLAYING / {String(current + 1).padStart(2, '0')}</p>
        <span className={pill}>{song.category} · {CATEGORY_LABELS[song.category]}</span>
      </div>

      <h4 className={cn(titleSizes[titleStep(song.name)], 'rs-type mt-4 uppercase leading-[0.94] xl:mt-[22px]')}>{song.name}</h4>
      {song.version && <p className="mt-2 text-[11px] font-medium uppercase tracking-[0.14em] text-ink-muted xl:text-xs">{song.version}</p>}

      <div className="mt-3 flex min-h-11 items-center justify-between gap-3">
        <p className="rs-type min-w-0 text-[23px] leading-tight xl:text-[27px]">
          <a href={song.spotifyUrl} target="_blank" rel="noopener noreferrer" className="hover:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-stylus-paper">
            {song.artist}<span className="sr-only"> (open this track on Spotify)</span>
          </a>
        </p>
        <Button ref={wantButton} variant="player" className={cn(icon, '-mr-3 [&_svg]:size-5 xl:[&_svg]:size-[22px]', isWanted && '[&_svg]:rounded-full [&_svg]:bg-stylus-paper [&_svg]:p-1 [&_svg]:text-acid-lime')} aria-label={isWanted ? 'Take this song off your Want List' : 'Add this song to your Want List'} onClick={() => toggleWant(song)}>
          {isWanted ? <Check strokeWidth={1.4} aria-hidden="true" /> : <Plus strokeWidth={1.4} aria-hidden="true" />}
        </Button>
      </div>

      {/* The drawn bar stays as it was; a transparent range input over it takes clicks, drags and arrow keys. */}
      <div className="group/seek relative mt-2 h-3.5 xl:mt-3">
        <div aria-hidden="true" className="absolute inset-x-0 top-1.5 h-px bg-stylus-paper/45" />
        <div aria-hidden="true" className="absolute left-0 top-1.5 h-px bg-stylus-paper" style={{ width: progress }} />
        <div aria-hidden="true" className="absolute top-[3px] -ml-[3px] size-[7px] rounded-full bg-stylus-paper transition-transform group-hover/seek:scale-150 group-has-[:focus-visible]/seek:scale-150" style={{ left: progress }} />
        <input type="range" aria-label="Seek" min={0} max={durationMs || 0} step={1000} value={Math.min(positionMs, durationMs || 0)} disabled={!durationMs}
          aria-valuetext={`${clock(positionMs)} of ${clock(durationMs)}`} onChange={event => embed.seek(Number(event.target.value))}
          className="absolute -inset-y-2 inset-x-0 m-0 w-full cursor-pointer appearance-none opacity-0 disabled:cursor-default" />
      </div>
      <div className="mt-1.5 flex justify-between text-xs font-medium tabular-nums tracking-[0.14em] text-ink-muted xl:mt-2 xl:text-[13px]">
        <span>{clock(positionMs)}</span>
        {/* Between the times, so nothing moves: the way to the Want List while this song or one of its looks is on it,
            or Undo just after the song came off. */}
        <span className="text-[11px] tracking-[0.04em] text-stylus-paper xl:text-xs">
          {news?.failed
            ? news.text
            : news?.undo
              ? <>Taken off · <Button variant="player" className={cn(listAction, 'inline h-auto p-0 text-[length:inherit] font-medium tracking-[inherit]')} onClick={() => { news.undo?.(); wantButton.current?.focus(); }}>Undo</Button></>
              : (isWanted || wantedLooks.size > 0) && <a href={isWanted ? '/home#want-songs' : '/home#wishlist'} className={listAction}>View Want List</a>}
        </span>
        <span>{durationMs ? clock(durationMs) : '–:––'}</span>
      </div>

      <div className="mt-3 flex items-center justify-between xl:mt-3.5">
        <Button variant="player" className={icon} aria-label="Shuffle" aria-pressed={shuffle} onClick={() => setShuffle(on => !on)}>
          <Shuffle strokeWidth={1.4} aria-hidden="true" />
          {shuffle && <span aria-hidden="true" className="absolute bottom-0.5 left-5 size-1 rounded-full bg-stylus-paper" />}
        </Button>
        <Button variant="player" className={icon} aria-label="Previous" onClick={previous}><SkipBack strokeWidth={1.4} aria-hidden="true" /></Button>
        <Button variant="playerPlay" className={cn('size-[76px] p-0 [&_svg]:size-[26px] xl:size-[92px] xl:[&_svg]:size-[30px]', !paused && 'text-acid-lime')} aria-label={silent ? 'Open in Spotify' : paused ? 'Play' : 'Pause'} onClick={togglePlay}>
          {paused ? <Play strokeWidth={1.3} className="ml-[3px] xl:ml-1" aria-hidden="true" /> : <Pause strokeWidth={1.3} aria-hidden="true" />}
        </Button>
        <Button variant="player" className={icon} aria-label="Next" onClick={() => setIndex(nextIndex(current, songs.length, shuffle))}><SkipForward strokeWidth={1.4} aria-hidden="true" /></Button>
        <Button variant="player" className={icon} aria-label="Repeat" aria-pressed={repeat} onClick={() => setRepeat(on => !on)}>
          <Repeat strokeWidth={1.4} aria-hidden="true" />
          {repeat && <span aria-hidden="true" className="absolute bottom-0.5 left-5 size-1 rounded-full bg-stylus-paper" />}
        </Button>
      </div>

      <p role="status" className="sr-only">{news && `${news.about}: ${news.text}`}</p>
      <p role="status" className="mt-2 text-xs text-stylus-paper/80 empty:hidden">
        {(stalled || failed) && <>{failed ? 'The Spotify player didn’t load. ' : 'Spotify didn’t start the track here. '}
          <a href={song.spotifyUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:opacity-70">Play it on Spotify</a></>}
      </p>
      {/* The embed that makes the sound; the controls above drive it. */}
      <div ref={embed.host} aria-hidden="true" inert className="pointer-events-none absolute size-px overflow-hidden opacity-0" />
    </section>

    <ShowTicker key={showKey(song)} notes={showNotes[showKey(song)] ?? null} show={`${song.house} ${song.season} ${song.year}`} />
  </SpinePage>;
}

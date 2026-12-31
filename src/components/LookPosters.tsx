import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Check, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { usePosterFit } from '@/components/ProductPoster';
import { lookName, lookWords, runLines } from '@/lib/look-words';

// Hold: lines run past a word that stays put. Swap: the word changes face. Echo: it fans up the card.
const MOVES = ['hold', 'swap', 'echo', 'hold', 'echo'] as const;
const FACES = ['hammer', 'serif', 'xxx'] as const;
const at = (i: number) => ({ '--i': i }) as CSSProperties;

/** One look in type, drawn at full size; the strip shows it small. Decorative: its button says the same in words. */
function LookPoster({ phrase, no }: { phrase: string; no: number }) {
  const { before, word, after } = lookWords(phrase);
  const move = MOVES[no % MOVES.length]!;
  // The narrow cut stands tallest: for a word on its own under running lines, and for any long one.
  const face = move === 'hold' || word.length > 7 ? 'xxx' : 'hammer';
  const box = useRef<HTMLSpanElement>(null);
  usePosterFit(box, move === 'echo' ? 0.66 : 1, `${phrase} ${move}`);

  return <span className="eh-kin ls-poster lk-poster" data-move={move} aria-hidden="true">
    <span className="lk-top"><span>{String(no + 1).padStart(2, '0')}</span><span>AI summary</span></span>
    {move === 'hold'
      ? <span className="lk-runs">{runLines(before, 3).map((line, i) => <span key={line} className="lk-run" data-face={FACES[i % 3]} style={{ ...at(i), '--len': line.length } as CSSProperties}>
        {/* Enough copies to cover the card twice, so the loop has no seam. */}
        <span>{Array.from({ length: 8 }, (_, n) => <span key={n}>{line}</span>)}</span>
      </span>)}</span>
      : <span className="lk-line">{before.join(' ')}</span>}
    <span ref={box} className="ls-poster-box">
      {move === 'hold' && <span data-face={face}>{word}</span>}
      {move === 'swap' && ['serif', face === 'xxx' ? 'hammer' : 'xxx', face].map((f, i) => <span key={f} data-face={f} style={at(i)}>{word}</span>)}
      {move === 'echo' && [3, 2, 1, 0].map(i => <span key={i} data-face={face} style={at(i)}>{word}</span>)}
    </span>
    {after && <span className="lk-line">{after}</span>}
  </span>;
}

/** A show's key looks as small type posters. Pointing at, focusing or tapping one opens it to full size and sets it moving;
 *  otherwise each moves once as its show comes up and then rests. The + on its corner puts the look on the Want List.
 *  `wanted` holds the looks already there, by their names on the list. */
export function LookPosters({ looks, wanted, onWant }: { looks: string[]; wanted: ReadonlySet<string>; onWant: (look: string) => void }) {
  const [open, setOpen] = useState<number | null>(null);
  const [plays, setPlays] = useState(0);
  const show = (i: number) => { if (open !== i) { setOpen(i); setPlays(n => n + 1); } };
  const list = useRef<HTMLUListElement>(null);
  // Safari doesn't focus a tapped button, so there is no blur to close it: a tap anywhere else does.
  useEffect(() => {
    if (open === null) return;
    const away = (event: PointerEvent) => { if (!list.current?.contains(event.target as Node)) setOpen(null); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);

  return <ul ref={list} className="lk" data-open={open !== null} onKeyDown={event => { if (event.key === 'Escape') setOpen(null); }}>
    {looks.slice(0, MOVES.length).map((phrase, i) => {
      const saved = wanted.has(lookName(phrase));
      return <li key={phrase} className="lk-slot" style={at(i)}>
        <div className="lk-card" data-open={open === i}
          onPointerLeave={event => { if (event.pointerType === 'mouse') setOpen(null); }}
          onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(null); }}>
          {/* Only the face opens the card. Pointing at the + of a closed one leaves it be, or the + would move from under the pointer. */}
          <button type="button" className="lk-face" aria-label={`Key look ${i + 1}: ${phrase}`}
            onPointerEnter={event => { if (event.pointerType === 'mouse') show(i); }}
            onFocus={event => { if (event.currentTarget.matches(':focus-visible')) show(i); }}
            // A tap opens the card and a second tap closes it; a mouse has already opened it by pointing.
            onPointerUp={event => { if (event.pointerType !== 'mouse') { if (open === i) setOpen(null); else show(i); } }}>
            <LookPoster key={open === i ? plays : 'rest'} phrase={phrase} no={i} />
          </button>
          <Button variant="player" className="lk-add" data-saved={saved} aria-label={`${saved ? 'Take' : 'Add'} ${phrase} ${saved ? 'off' : 'to'} your Want List`} onClick={() => onWant(phrase)}>
            <span>{saved ? <Check strokeWidth={2} aria-hidden="true" /> : <Plus strokeWidth={2} aria-hidden="true" />}</span>
          </Button>
        </div>
      </li>;
    })}
  </ul>;
}

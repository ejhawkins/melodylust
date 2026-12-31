import { useLayoutEffect, useRef, type CSSProperties, type RefObject } from "react";
import { posterFit, posterWords } from "@/lib/product-poster";

const MOVES = ["hold", "swap", "echo"] as const;
const at = (i: number) => ({ "--i": i }) as CSSProperties;

/** Sizes every [data-face] word in a poster's box to fill it, and again whenever the box or the fonts change. `share` is how
 *  much of the box's height the word takes; the three echoes behind it divide the rest. `words` names what is being fitted. */
export function usePosterFit(box: RefObject<HTMLElement | null>, share: number, words: string) {
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => {
      const faces = [...el.querySelectorAll<HTMLElement>("[data-face]")];
      const room = { width: el.clientWidth, height: el.clientHeight * share };
      // Every read before the first write, so the fit costs one layout however many words there are.
      const fits = faces.map(w => posterFit(w.offsetWidth / (parseFloat(getComputedStyle(w).fontSize) || 1), room));
      el.style.setProperty("--step", `${(el.clientHeight - room.height) / 3}px`);
      faces.forEach((w, i) => {
        const { size, stretch } = fits[i]!;
        if (!size) return;
        w.style.setProperty("--size", `${size}px`);
        w.style.setProperty("--stretch", String(stretch));
      });
    };
    fit();
    const watch = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fit);
    watch?.observe(el);
    document.fonts?.addEventListener?.("loadingdone", fit);
    return () => { watch?.disconnect(); document.fonts?.removeEventListener?.("loadingdone", fit); };
  }, [box, share, words]);
}

/** A product set in type instead of photographed, in the manner of /home's formula cards (it borrows their .eh-kin faces and
 *  grounds). Each piece takes the next of three looks, moves once as it arrives and then rests. Decorative: the card gives
 *  the same name and colour in words. */
export function ProductPoster({ name, color, no }: { name: string; color: string; no: number }) {
  const { word, rest } = posterWords(name);
  const move = MOVES[no % MOVES.length]!;
  const face = word.length > 7 ? "xxx" : "hammer"; // a long word needs the narrow cut to stay tall
  const box = useRef<HTMLSpanElement>(null);

  usePosterFit(box, move === "echo" ? 0.74 : 1, `${word} ${move}`);

  const line = <>{rest && <span data-face="serif">{rest}</span>}<span data-face="hammer">{color}</span></>;
  return (
    <div className="eh-kin ls-poster" data-move={move} aria-hidden="true">
      <span className="ls-poster-line">
        {move === "hold" ? [0, 1, 2, 3].map(n => <span key={n}>{line}</span>) : <span>{line}</span>}
      </span>
      <span ref={box} className="ls-poster-box">
        {move === "hold" && <span data-face={face}>{word}</span>}
        {move === "swap" && ["serif", face === "xxx" ? "hammer" : "xxx", face].map((f, i) => <span key={f} data-face={f} style={at(i)}>{word}</span>)}
        {move === "echo" && [3, 2, 1, 0].map(i => <span key={i} data-face={face} style={at(i)}>{word}</span>)}
      </span>
    </div>
  );
}

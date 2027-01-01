import { useState, type KeyboardEvent } from "react";
import { ArrowUpRight, Check, Disc3, Grid2x2, MoveHorizontal, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAlbumArt } from "@/lib/album-art";
import { AXES, FIT_ITEMS, fitWish, inQuadrants, quadrantPoles, quadrantStep, savedFitWish, type FitLook } from "@/lib/fit-compass";
import { songTitle } from "@/lib/want-posters";
import { addWish, removeWish, useWishlist } from "@/lib/wishlist";

/** The Style Matrix in the library's width, leading its Moodboards: its four looks where the full board has them, the picked one's song, and its
 *  place on the Want List. Picking never plays anything, and saving here isn't a vote: those belong to the full board. */
export function FitCompassWidget({ onOpen }: { onOpen: () => void }) {
  const item = FIT_ITEMS[0]!, looks = inQuadrants(item);
  const [active, setActive] = useState(looks[0]!);
  const saved = savedFitWish(useWishlist(), item, active);
  const art = useAlbumArt(active.song.spotify);
  const poles = quadrantPoles(active.quadrant);

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const next = looks.find(look => look.quadrant === quadrantStep(active.quadrant, event.key));
    if (!next) return; // the edge of the matrix: the key goes back to scrolling the panel
    event.preventDefault();
    setActive(next);
    event.currentTarget.querySelector<HTMLElement>(`[data-look="${next.id}"]`)?.focus();
  };
  const toggle = () => {
    if (saved) { removeWish(saved.id); toast("Removed from your Want List"); return; }
    if (addWish(fitWish(item, active))) toast("Saved to your Want List", { description: `${active.title} · ${item.name}` });
    else toast("Couldn't save that. This device's storage may be full.");
  };
  const name = (look: FitLook) => `${look.num}: ${look.title} — ${quadrantPoles(look.quadrant).x}, ${quadrantPoles(look.quadrant).y}`;

  return (
    <section className="fcw" aria-labelledby="fcw-title">
      <div className="fcw-in">
        <header className="fcw-head">
          <h4 id="fcw-title" className="fcw-kicker">Style Matrix <span>{item.name.replace(/^The /, "")}</span></h4>
          <Button variant="listenText" size="none" className="fcw-open" aria-label="Open the full Style Matrix" onClick={onOpen}>Open<ArrowUpRight aria-hidden /></Button>
        </header>
        <div className="fcw-grid" role="radiogroup" aria-label={`Four ways to wear ${item.name}`} onKeyDown={onKeyDown}>
          {looks.map(look => {
            const on = look.id === active.id, { x, y, side } = look.crop;
            // The photos load straight away: until one has, its crop sits outside the tile, where a lazy photo would never start.
            return <button key={look.id} type="button" role="radio" data-look={look.id} className="fcw-tile" aria-checked={on} tabIndex={on ? 0 : -1} aria-label={name(look)} onClick={() => setActive(look)}>
              <img src={look.images[0]!.src} alt="" style={{ width: `${100 / side}%`, left: `${-100 * x / side}%`, top: `${-100 * y / side}%` }} />
              <span aria-hidden>{look.num.replace(/\D/g, "")}</span>
            </button>;
          })}
        </div>
        <p className="fcw-axis"><span data-on={poles.x === AXES.left}>{AXES.left}</span> <MoveHorizontal aria-hidden /> <span data-on={poles.x === AXES.right}>{AXES.right}</span> · <span data-on>{poles.y}</span></p>
        <div className="fcw-foot">
          <span className="fcw-art">{art ? <img src={art} alt="" /> : <Disc3 aria-hidden />}</span>
          <div className="fcw-text">
            <p className="fcw-title">{active.title}</p>
            <p className="fcw-song" title={`${active.song.title} — ${active.song.artist}`}>{songTitle(active.song.title)} — {active.song.artist}</p>
          </div>
          <Button variant="listenWant" size="round" aria-pressed={!!saved} aria-label={`Keep ${active.title} on your Want List`} onClick={toggle}>{saved ? <Check aria-hidden /> : <Plus aria-hidden />}</Button>
        </div>
      </div>
    </section>
  );
}

/** The widget once the library is folded to its rail: one way through to the full Style Matrix. */
export function FitCompassRail({ onOpen }: { onOpen: () => void }) {
  return <Button variant="listenIcon" size="round" className="fcw-rail" aria-label="Open the Style Matrix" title="Style Matrix" onClick={onOpen}><Grid2x2 aria-hidden /></Button>;
}

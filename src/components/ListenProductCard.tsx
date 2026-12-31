import { LikeButton } from "@/components/LikeButton";
import { useEffect, useState, type SVGProps } from "react";
import { ChevronRight, ShoppingBag, X } from "lucide-react";
import amber from "@/assets/shades-amber.webp";
import black from "@/assets/shades-black.webp";
import tortoise from "@/assets/shades-tortoise.webp";
import { ProductPoster } from "@/components/ProductPoster";
import { Button } from "@/components/ui/button";
import { findWish } from "@/lib/listening-room";
import { cn } from "@/lib/utils";
import { addWish, removeWish, useWishlist } from "@/lib/wishlist";

export type FeaturedProduct = {
  id: string;
  kicker: string;
  name: string;
  collection: string;
  price: string;
  sizes: readonly string[];
  /** One photo per colour, kept for the Want List (the card itself shows none); swatch is a Tailwind colour class backed by a token in src/styles.css. */
  colors: readonly { name: string; image: string; alt: string; swatch: string; /** A hex colour, for pieces from Contentful, which carry no class. */ swatchColor?: string }[];
};

/** The Shield Aviator, the product the gilded-verdant-harmony home page features. Its photos are real files here, so they
 *  load on any host (the originals are Lovable-hosted assets that only resolve on Lovable). */
export const shieldAviator: FeaturedProduct = {
  id: "shield-aviator",
  kicker: "Fashion month edit",
  name: "Shield Aviator",
  collection: "The Shades Edit",
  price: "$420",
  sizes: ["S", "M", "L"],
  colors: [
    { name: "Tortoise", image: tortoise, alt: "Tortoise shield sunglasses", swatch: "bg-product-tortoise" },
    { name: "Amber", image: amber, alt: "Amber shield sunglasses", swatch: "bg-product-amber" },
    { name: "Black", image: black, alt: "Black shield sunglasses", swatch: "bg-product-black" },
  ],
};

const shades = [shieldAviator.colors[0]!, shieldAviator.colors[1]!, shieldAviator.colors[2]!];
const rotate = (n: number) => [shades[n % 3]!, shades[(n + 1) % 3]!, shades[(n + 2) % 3]!];
const piece = (n: number, id: string, name: string, price: string, sizes: readonly string[] = ["S", "M", "L"]): FeaturedProduct =>
  ({ id, kicker: "Fashion month edit", name, collection: "The Shades Edit", price, sizes, colors: rotate(n) });

/** Up to ten pieces shown during one listening session, one at a time. Placeholder line-up until the real catalogue is wired in. */
export const sessionProducts: readonly FeaturedProduct[] = [
  shieldAviator,
  piece(1, "visor-wrap", "Visor Wrap", "$385"),
  piece(2, "cat-eye-shield", "Cat-Eye Shield", "$410"),
  piece(0, "runway-mask", "Runway Mask", "$460"),
  piece(1, "oval-noir", "Oval Noir", "$340"),
  piece(2, "pilot-gilt", "Pilot Gilt", "$395"),
  piece(0, "square-frame", "Square Frame", "$360"),
  piece(1, "butterfly-lens", "Butterfly Lens", "$430"),
  piece(2, "rimless-sport", "Rimless Sport", "$375"),
  piece(0, "encore-shield", "Encore Shield", "$450"),
];
export const MAX_SESSION_PRODUCTS = 10;

const REMINDER_AFTER_MS = 60 * 60 * 1000; // an hour

/** A featured-product card, the gilded-verdant-harmony hero card brought into the listening room (shown over its hero on
 *  phones). It appears five seconds after mobile song playback is requested; each piece is set in type, a swatch changes the colour it names, S / M / L picks a size,
 *  Wishlist saves the piece to the Want List and the heart saves it to Favourites and the Want List together. Closing it keeps it away for an hour behind a gold bag button; after
 *  that it comes back on its own as a reminder. The hidden time is stored per product, so each card keeps its own. */
export function ListenProductCard({ active, products = sessionProducts, songKey }: { active: boolean; products?: readonly FeaturedProduct[]; songKey?: string }) {
  const lineup = products.slice(0, MAX_SESSION_PRODUCTS);
  const [index, setIndex] = useState(0);
  const product = lineup[Math.min(index, lineup.length - 1)] ?? shieldAviator;
  const hiddenKey = `ml-hero-card-hidden-at:shop`;
  const [revealed, setRevealed] = useState(false);
  const [open, setOpen] = useState(true);
  const [reminder, setReminder] = useState(false);
  const [colorIndex, setColorIndex] = useState(0);
  const [size, setSize] = useState(product.sizes[1] ?? product.sizes[0] ?? "");
  const items = useWishlist();
  const saved = findWish(items, "piece", product.name, product.collection);
  const color = product.colors[colorIndex] ?? product.colors[0];

  // One piece at a time: a new song (after the first) brings the next one, until all of this session's pieces have shown.
  const [lastSong, setLastSong] = useState(songKey);
  if (songKey !== lastSong) {
    setLastSong(songKey);
    if (revealed) setIndex(i => Math.min(i + 1, lineup.length - 1));
  }
  // A line-up of its own for this song (its pieces from Contentful) starts from its first piece.
  const lineupKey = lineup.map(p => p.id).join("|");
  const [lastLineup, setLastLineup] = useState(lineupKey);
  if (lineupKey !== lastLineup) { setLastLineup(lineupKey); setIndex(0); }
  useEffect(() => { setColorIndex(0); setSize(product.sizes[1] ?? product.sizes[0] ?? ""); }, [product]);

  useEffect(() => {
    setRevealed(false);
    if (!active) return;
    const timer = window.setTimeout(() => setRevealed(true), 5000);
    return () => window.clearTimeout(timer);
  }, [active]);

  // Hidden less than an hour ago: stay hidden. Longer ago: come back as a reminder.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(hiddenKey);
      if (!raw) return;
      const hiddenAt = Number(raw);
      if (Number.isFinite(hiddenAt) && Date.now() - hiddenAt < REMINDER_AFTER_MS) setOpen(false);
      else { window.localStorage.removeItem(hiddenKey); setReminder(true); }
    } catch { /* storage unavailable: the card shows as usual */ }
  }, [hiddenKey]);

  const hide = () => {
    setOpen(false);
    try { window.localStorage.setItem(hiddenKey, String(Date.now())); } catch { /* ignore */ }
  };
  const show = () => {
    setOpen(true);
    setReminder(false);
    try { window.localStorage.removeItem(hiddenKey); } catch { /* ignore */ }
  };
  // The piece as the Want List keeps it, in the colour and size picked on the card.
  const saveWish = () => { if (color) addWish({ kind: "piece", name: product.name, detail: product.price, link: "", note: size ? `${color.name} · Size ${size}` : color.name, from: product.collection, image: color.image }); };
  const toggleWish = () => {
    if (saved) { removeWish(saved.id); return; }
    saveWish();
  };

  if (!active || !revealed || !color) return null;

  if (!open) {
    return (
      <Button variant="listenHeart" size="round" className="ls-product-bag" aria-label="Show featured product" title="Show featured product" onClick={show}>
        <ShoppingBag aria-hidden="true" />
      </Button>
    );
  }

  return (
    <aside className="ls-product" aria-label="Featured product">
      <Button variant="productRound" size="roundSm" className="ls-product-close" aria-label="Hide featured product" title="Hide featured product" onClick={hide}>
        <X aria-hidden="true" />
      </Button>
      <div className="ls-product-card">
        {/* The piece in type, never a photo. A new piece or colour is a new poster, so it makes its entrance again. */}
        <div className="ls-product-poster">
          <ProductPoster key={`${product.id} ${color.name}`} name={product.name} color={color.name} no={index} />
        </div>

        {/* The plate below: what it is, the choices and the actions */}
        <div className="ls-product-plate">
          <div className="ls-product-head">
            <div className="min-w-0">
              <p className="ls-product-kicker">{reminder ? `Reminder · ${product.kicker}` : product.kicker}</p>
              <h2 className="sr-only">{product.name}</h2>{/* the poster above says it in type */}
              <p className="ls-product-meta">{product.collection} · {color.name}</p>
            </div>
            <span className="ls-product-price">{product.price}</span>
          </div>

          {(product.colors.length > 1 || product.sizes.length > 0) && <div className="ls-product-pick">
            {/* One colour is no choice: a lone swatch only shows from Contentful pieces with a single photo. */}
            {product.colors.length > 1 && <div className="ls-product-group" role="group" aria-label="Choose color">
              {product.colors.map((option, index) => (
                <Button key={option.name} variant="productSwatch" size="dot" aria-label={option.name} aria-pressed={colorIndex === index}
                  onClick={() => setColorIndex(index)}>
                  <span className={cn("block size-full rounded-full", option.swatch)} style={option.swatchColor ? { backgroundColor: option.swatchColor } : undefined} aria-hidden="true" />
                </Button>
              ))}
            </div>}
            {product.sizes.length > 0 && (
              <div className="ls-product-group" role="group" aria-label="Choose size">
                {product.sizes.map(option => (
                  <Button key={option} variant="productSize" size="dot" aria-label={`Size ${option}`} aria-pressed={size === option} onClick={() => setSize(option)}>{option}</Button>
                ))}
              </div>
            )}
          </div>}

          <div className="ls-product-actions">
            {/* A favourite from the bag is also wanted: hearting files the piece in the Want List too. Taking the heart off
                leaves the Want List alone; the Wishlist button beside it is what removes it. */}
            <LikeButton look="quick" kind="fashion" id={`product-${product.name}`} name={product.name} sub={product.price} image={color.image}
              into="your favorites and Want List" onLike={liked => { if (liked && !saved) saveWish(); }} />
            <Button variant="productWish" size="pill" aria-pressed={Boolean(saved)} aria-label={saved ? "Remove from wishlist" : "Add to wishlist"} onClick={toggleWish}>
              <Hanger aria-hidden="true" className={cn(saved && "is-saved")} />
              {saved ? "Wishlisted" : "Wishlist"}
            </Button>
          </div>
          {lineup.length > 1 && (
            <div className="ls-product-step">
              <span aria-live="polite">{index + 1} / {lineup.length}</span>
              {index < lineup.length - 1 && (
                <Button variant="productWish" size="pill" onClick={() => setIndex(i => i + 1)}>Next piece <ChevronRight aria-hidden="true" /></Button>
              )}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}

/** A coat hanger in lucide's line style (lucide has none): the Want List's mark on the product card, so it reads apart
 *  from the heart beside it. Saved, the hanger fills in. */
function Hanger(props: SVGProps<SVGSVGElement>) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M9.5 6.5a2.5 2.5 0 1 1 3.6 2.24c-.66.32-1.1.98-1.1 1.71V11" />
      <path d="M12 11 2.9 17.1A1 1 0 0 0 3.46 19h17.08a1 1 0 0 0 .56-1.9z" className="ls-hanger-body" />
    </svg>
  );
}

import { useEffect, useState } from 'react';
import { Check, Plus } from 'lucide-react';
import { lookupProducts, lookupShopCatalog } from '@/lib/products.functions';
import { formatPrice, type ShopProduct } from '@/lib/farfetch';
import { genreWardrobe, pickFallback, wardrobeFrom } from '@/lib/genre-wardrobe';
import { addWish, removeWish, useWishlist } from '@/lib/wishlist';

type DrawerState = { status: 'loading' | 'ready' | 'empty'; products: ShopProduct[]; source: 'genre' | 'edit' };

/** Fewer live matches than this and the drawer shows the house's catalogue edit instead. */
const ENOUGH = 2;

/** Sound-tuned wardrobe: real Farfetch pieces for the searched artist's genre, each one tap from the Want List.
 *  Live genre matches first; too few (or no key) and it shows the current catalogue edit; nothing at all and it
 *  stays out of the way. Product photos are the provider's own; a card whose photo fails is hidden, never replaced. */
export function GenreWardrobe({ artist, genre }: { artist: string; genre: string }) {
  const [state, setState] = useState<DrawerState>({ status: 'loading', products: [], source: 'genre' });
  const [broken, setBroken] = useState<string[]>([]);
  const wishes = useWishlist();
  const { items } = genreWardrobe(genre);
  const from = wardrobeFrom(artist, genre);

  useEffect(() => {
    let current = true; // a newer artist or genre replaces this one's answer
    setState({ status: 'loading', products: [], source: 'genre' }); setBroken([]);
    // ?products=test reads the saved Farfetch file for the fallback edit, on the dev server only (as the home Shop does).
    const test = new URLSearchParams(window.location.search).get('products') === 'test';
    const fallback = () => lookupShopCatalog({ data: { test } })
      .then(response => pickFallback(response.products, items))
      .catch(() => [] as ShopProduct[]);
    Promise.all(items.map(item => lookupProducts({ data: { item, limit: 1 } }).then(r => r.products).catch(() => [] as ShopProduct[])))
      .then(async lists => {
        const live = lists.flat().filter((product, index, all) => all.findIndex(other => other.id === product.id) === index);
        if (live.length >= ENOUGH) return { products: live, source: 'genre' as const };
        return { products: await fallback(), source: 'edit' as const };
      })
      .then(({ products, source }) => { if (current) setState({ status: products.length ? 'ready' : 'empty', products, source }); });
    return () => { current = false; };
  }, [artist, genre]);

  const shown = state.products.filter(product => !broken.includes(product.id));
  if (state.status === 'empty' || (state.status === 'ready' && !shown.length)) return null;
  const savedItem = (product: ShopProduct) => wishes.find(wish => wish.kind === 'piece' && wish.name === product.name && wish.detail === product.brand);
  const toggle = (product: ShopProduct) => {
    const existing = savedItem(product);
    if (existing) { removeWish(existing.id); return; }
    addWish({ kind: 'piece', name: product.name, detail: product.brand, link: product.link, image: product.image, note: `Curated for ${artist} · ${genre}`, from });
  };

  return <section className="genre-wardrobe" aria-label={`Sound-tuned wardrobe for ${artist}, ${genre}`} aria-busy={state.status === 'loading'}>
    <header className="genre-wardrobe-head">
      <span className="genre-wardrobe-kicker">Sound-tuned wardrobe · {genre}</span>
      <p className="genre-wardrobe-deck">Curated silhouettes matching the sonic profile of {artist}</p>
    </header>
    {state.status === 'loading'
      ? <ul className="genre-wardrobe-grid" aria-hidden="true">{items.map(item => <li key={item} className="genre-wardrobe-card genre-wardrobe-card--skeleton"><span className="genre-wardrobe-frame" /><span className="genre-wardrobe-line" /><span className="genre-wardrobe-line genre-wardrobe-line--short" /></li>)}</ul>
      : <ul className="genre-wardrobe-grid">{shown.map((product, index) => {
        const saved = Boolean(savedItem(product));
        return <li key={product.id} className="genre-wardrobe-card">
          <a className="genre-wardrobe-frame" href={product.link} target="_blank" rel="noopener noreferrer" aria-label={`${product.brand} ${product.name} on Farfetch`}>
            <img src={product.image} alt={`${product.brand} ${product.name}`} width={400} height={500} loading="lazy" onError={() => setBroken(ids => [...ids, product.id])} />
            <span className="genre-wardrobe-no" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
          </a>
          <button type="button" className="genre-wardrobe-want" data-saved={saved} aria-pressed={saved}
            aria-label={saved ? `Remove ${product.brand} ${product.name} from Want List` : `Save ${product.brand} ${product.name} to Want List`}
            onClick={() => toggle(product)}>
            {saved ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />}<span>{saved ? 'In Edit' : 'Want List'}</span>
          </button>
          <span className="genre-wardrobe-house">{product.brand}</span>
          <span className="genre-wardrobe-name">{product.name}</span>
          <span className="genre-wardrobe-price">{formatPrice(product.price, product.currency)}</span>
        </li>;
      })}</ul>}
    {state.status === 'ready' && <p className="genre-wardrobe-note">{state.source === 'genre'
      ? `Pieces found on Farfetch for ${genre.toLowerCase()}: ${items.join(', ')}. Prices and stock change.`
      : 'No close genre matches on Farfetch right now, so this is the current Melody Lust edit. Prices and stock change.'}</p>}
  </section>;
}

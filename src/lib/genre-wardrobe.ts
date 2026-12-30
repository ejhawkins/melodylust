// Sound-tuned wardrobe: a searched artist's genre → the garments to look for on Farfetch.
// Pure and browser-safe, so the mapping is unit-tested without a key. Each item is a search
// keyword lookupProducts accepts (lowercase letters, spaces and hyphens).
import type { ShopProduct } from './farfetch';

export type GenreWardrobe = { genre: string; items: string[] };

/** Families of genres, matched by a word in the genre's name. First match wins, so the
 *  narrow scenes (darkwave, grime, indie sleaze) sit before the broad ones (rock, hip hop). */
const FAMILIES: { match: RegExp; items: string[] }[] = [
  { match: /neo.?soul|soul|r&b|rnb|rhythm and blues|funk/i, items: ['silk shirt', 'wide leg trousers', 'suede jacket', 'loafers'] },
  { match: /darkwave|goth|post.?punk|industrial|coldwave|new wave/i, items: ['leather coat', 'mesh top', 'combat boots', 'silver ring'] },
  { match: /grime|drill|uk garage/i, items: ['track jacket', 'cargo trousers', 'puffer jacket', 'sneakers'] },
  { match: /indie sleaze|electroclash|indie|garage rock|britpop/i, items: ['skinny jeans', 'leather jacket', 'striped top', 'ankle boots'] },
  { match: /hip.?hop|rap|trap/i, items: ['bomber jacket', 'denim jacket', 'cargo trousers', 'sneakers'] },
  { match: /techno|house|electronic|edm|trance|dance(?!hall)|ambient/i, items: ['mesh top', 'nylon jacket', 'wide leg trousers', 'sunglasses'] },
  { match: /metal|punk|hardcore|grunge/i, items: ['leather jacket', 'band t-shirt', 'plaid shirt', 'boots'] },
  { match: /rock|alternative|shoegaze/i, items: ['leather jacket', 'denim jacket', 'slim jeans', 'boots'] },
  { match: /jazz|blues|swing|bossa/i, items: ['tailored blazer', 'pleated trousers', 'knit polo', 'loafers'] },
  { match: /latin|reggaeton|salsa|bachata|dembow|afrobeat|dancehall|reggae/i, items: ['linen shirt', 'tank top', 'wide leg trousers', 'sandals'] },
  { match: /folk|country|americana|bluegrass/i, items: ['denim shirt', 'suede jacket', 'prairie dress', 'cowboy boots'] },
  { match: /classical|opera|orchestral|baroque/i, items: ['wool coat', 'tailored trousers', 'silk blouse', 'oxford shoes'] },
  { match: /pop|k.?pop|synth/i, items: ['cropped cardigan', 'mini skirt', 'slip dress', 'shoulder bag'] },
];

/** When a genre names none of the families, the edit falls back to the house's everyday staples. */
const STAPLES = ['tailored blazer', 'slip dress', 'leather jacket', 'shoulder bag'];

/** The song genre the artist's top songs share most (ties go to the first song's). Null when none name one. */
export function leadGenre(genres: readonly (string | null | undefined)[]): string | null {
  const named = genres.map(genre => genre?.trim()).filter((genre): genre is string => Boolean(genre));
  if (!named.length) return null;
  const count = (genre: string) => named.filter(other => other.toLowerCase() === genre.toLowerCase()).length;
  return named.reduce((best, genre) => (count(genre) > count(best) ? genre : best), named[0]!);
}

/** A genre's wardrobe: up to four garment keywords to search, tuned to the sound. */
export function genreWardrobe(genre: string): GenreWardrobe {
  const family = FAMILIES.find(entry => entry.match.test(genre));
  return { genre: genre.trim(), items: (family?.items ?? STAPLES).slice(0, 4) };
}

/** How a saved piece is filed, so the card and the Want List agree on what's saved. */
export const wardrobeFrom = (artist: string, genre: string) => `Genre Search: ${artist} (${genre})`;

/** Up to `limit` pieces from the fallback catalogue, the ones whose names share a garment word with the
 *  wardrobe first, then the rest in catalogue order, so the drawer always holds a full edit. */
export function pickFallback(products: readonly ShopProduct[], items: readonly string[], limit = 4): ShopProduct[] {
  const words = new Set(items.flatMap(item => item.split(/[\s-]+/)).filter(word => word.length > 3));
  const fits = (product: ShopProduct) => product.name.toLowerCase().split(/[^a-z]+/).some(word => words.has(word));
  return [...products.filter(fits), ...products.filter(product => !fits(product))].slice(0, limit);
}

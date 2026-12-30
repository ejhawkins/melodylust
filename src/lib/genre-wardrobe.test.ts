import { describe, expect, it } from 'vitest';
import { genreWardrobe, leadGenre, pickFallback, wardrobeFrom } from './genre-wardrobe';
import type { ShopProduct } from './farfetch';

const product = (id: string, name: string): ShopProduct => ({ id, brand: 'Off-White', name, price: 500, currency: 'USD', image: `https://cdn/${id}.jpg`, link: `https://farfetch/${id}` });

describe('leadGenre', () => {
  it('picks the genre most songs share, case-insensitively', () => {
    expect(leadGenre(['Pop', 'Neo-Soul', 'neo-soul'])).toBe('Neo-Soul');
  });
  it('keeps the first song’s genre on a tie and skips missing ones', () => {
    expect(leadGenre([null, 'Grime', 'Rap'])).toBe('Grime');
    expect(leadGenre([null, undefined, ' '])).toBeNull();
  });
});

describe('genreWardrobe', () => {
  it('tunes the narrow scenes before the broad ones', () => {
    expect(genreWardrobe('Darkwave').items).toContain('combat boots');
    expect(genreWardrobe('Grime').items).toContain('track jacket');
    expect(genreWardrobe('Indie Sleaze').items).toContain('skinny jeans');
    expect(genreWardrobe('Neo-Soul').items).toContain('silk shirt');
  });
  it('falls back to staples for a genre it doesn’t know', () => {
    expect(genreWardrobe('Vaporwave Polka').items).toEqual(['tailored blazer', 'slip dress', 'leather jacket', 'shoulder bag']);
  });
  it('only gives keywords the product search accepts', () => {
    for (const genre of ['Neo-Soul', 'Darkwave', 'Grime', 'Indie Sleaze', 'Hip Hop', 'Techno', 'Metal', 'Rock', 'Jazz', 'Reggaeton', 'Country', 'Opera', 'K-Pop', 'Unknown']) {
      const { items } = genreWardrobe(genre);
      expect(items.length).toBeGreaterThan(1);
      expect(items.length).toBeLessThanOrEqual(4);
      for (const item of items) expect(item).toMatch(/^[a-z][a-z -]*$/);
    }
  });
});

describe('pickFallback', () => {
  it('puts catalogue pieces that fit the wardrobe first, then fills up to the limit', () => {
    const catalogue = [product('1', 'Logo cardigan'), product('2', 'Leather jacket'), product('3', 'Satin slip dress'), product('4', 'Mini skirt'), product('5', 'Tote bag')];
    expect(pickFallback(catalogue, ['leather jacket', 'slip dress']).map(p => p.id)).toEqual(['2', '3', '1', '4']);
  });
});

it('files saves under the artist and genre', () => {
  expect(wardrobeFrom('Frank Ocean', 'R&B')).toBe('Genre Search: Frank Ocean (R&B)');
});

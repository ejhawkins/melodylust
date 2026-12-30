import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ products: vi.fn(), catalog: vi.fn(), songs: vi.fn() }));
vi.mock('@/lib/products.functions', () => ({ lookupProducts: mocks.products, lookupShopCatalog: mocks.catalog }));
vi.mock('@/lib/freqblog.functions', () => ({ lookupArtistSongs: mocks.songs, lookupTrackDetails: vi.fn() }));

const { ArtistSongs } = await import('./ArtistSongs');

const piece = (id: string, name: string, brand = 'Saint Laurent') => ({ id, brand, name, price: 1290, currency: 'USD', image: `https://cdn.example/${id}.jpg`, link: `https://www.farfetch.com/${id}` });
const song = (title: string, genre: string | null) => ({ title, album: null, year: null, genre, spotifyUrl: `https://open.spotify.com/track/${title}` });
const stored = () => JSON.parse(window.localStorage.getItem('ml-wishlist') ?? '[]') as { name: string; detail: string; from: string; note: string; image: string }[];

beforeEach(() => {
  mocks.songs.mockResolvedValue({ songs: [song('Nights', 'R&B'), song('Pink + White', 'R&B'), song('Ivy', 'Pop')], status: 'ok' });
  mocks.catalog.mockResolvedValue({ products: [], error: '', source: 'live' });
});
afterEach(() => { cleanup(); window.localStorage.clear(); vi.clearAllMocks(); });

describe('Sound-tuned wardrobe under an artist’s top songs', () => {
  it('searches the lead genre’s garments and saves a piece to the Want List, then removes it', async () => {
    mocks.products.mockImplementation(async ({ data }: { data: { item: string } }) => ({ products: [piece(data.item, `${data.item} in black`)], status: 'ok' }));
    render(<ArtistSongs artist="Frank Ocean" />);
    expect(await screen.findByText('Sound-tuned wardrobe · R&B')).toBeTruthy();
    expect(screen.getByText('Curated silhouettes matching the sonic profile of Frank Ocean')).toBeTruthy();
    await screen.findByText('silk shirt in black');
    expect(mocks.products.mock.calls.map(([call]) => call.data.item)).toEqual(['silk shirt', 'wide leg trousers', 'suede jacket', 'loafers']);

    const want = screen.getByRole('button', { name: 'Save Saint Laurent silk shirt in black to Want List' });
    expect(want.getAttribute('aria-pressed')).toBe('false');
    act(() => { fireEvent.click(want); });
    expect(stored()).toMatchObject([{ name: 'silk shirt in black', detail: 'Saint Laurent', note: 'Curated for Frank Ocean · R&B', from: 'Genre Search: Frank Ocean (R&B)', image: 'https://cdn.example/silk shirt.jpg' }]);
    const saved = await screen.findByRole('button', { name: 'Remove Saint Laurent silk shirt in black from Want List' });
    expect(saved.getAttribute('aria-pressed')).toBe('true');
    expect(saved.textContent).toBe('In Edit');
    act(() => { fireEvent.click(saved); });
    expect(stored()).toEqual([]);
  });

  it('falls back to the catalogue edit when the genre finds too little', async () => {
    mocks.products.mockResolvedValue({ products: [], status: 'not_configured' });
    mocks.catalog.mockResolvedValue({ products: [piece('c1', 'Logo cardigan', 'Off-White'), piece('c2', 'Satin slip dress', 'Off-White')], error: '', source: 'live' });
    render(<ArtistSongs artist="Frank Ocean" />);
    expect(await screen.findByText('Satin slip dress')).toBeTruthy();
    expect(screen.getByText(/this is the current Melody Lust edit/)).toBeTruthy();
  });

  it('stays out of the way with no pieces anywhere, and with no genre', async () => {
    mocks.products.mockRejectedValue(new Error('down'));
    mocks.catalog.mockRejectedValue(new Error('down'));
    render(<ArtistSongs artist="Frank Ocean" />);
    await screen.findByText('Nights');
    await waitFor(() => expect(screen.queryByText(/Sound-tuned wardrobe/)).toBeNull());
    cleanup();
    mocks.songs.mockResolvedValue({ songs: [song('Untitled', null)], status: 'ok' });
    render(<ArtistSongs artist="Someone" />);
    await screen.findByText('Untitled');
    expect(screen.queryByText(/Sound-tuned wardrobe/)).toBeNull();
  });
});

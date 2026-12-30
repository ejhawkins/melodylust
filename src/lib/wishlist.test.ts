import { afterEach, describe, expect, it, vi } from 'vitest';
import { addWish, onWishAdded } from './wishlist';

const stored = () => JSON.parse(window.localStorage.getItem('ml-wishlist') ?? '[]') as { name: string; image?: string }[];
const coat = { kind: 'piece' as const, name: 'Vintage black wool coat', detail: 'Thrifted', link: '', note: '', image: 'data:image/jpeg;base64,AAAA' };

afterEach(() => { vi.restoreAllMocks(); window.localStorage.clear(); });

describe('addWish', () => {
  it('keeps a reader’s own piece with its uploaded photo', () => {
    expect(addWish(coat)).toBe(true);
    expect(stored()).toMatchObject([{ name: 'Vintage black wool coat', image: 'data:image/jpeg;base64,AAAA' }]);
  });

  it('finds a pick saved back when Stylust was called Stylist AI', () => {
    window.localStorage.setItem('ml-wishlist', JSON.stringify([{ ...coat, id: '1', from: 'Stylist AI' }]));
    expect(addWish({ ...coat, from: 'Stylust' })).toBe(false);
    expect(stored()).toHaveLength(1);
  });

  it('says nothing was added when device storage is full', () => {
    const heard = vi.fn();
    const stop = onWishAdded(heard);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('full', 'QuotaExceededError'); });
    expect(addWish(coat)).toBe(false);
    expect(heard).not.toHaveBeenCalled();
    stop();
  });
});

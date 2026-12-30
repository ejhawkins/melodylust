import { describe, expect, it } from 'vitest';
import { fitWithin, isUploadedPhoto, shrinkPhoto } from './upload-photo';

describe('fitWithin', () => {
  it('scales the longest side down to the limit, keeping the shape', () => {
    expect(fitWithin(3000, 4000)).toEqual({ width: 540, height: 720 });
    expect(fitWithin(4000, 1000, 800)).toEqual({ width: 800, height: 200 });
  });
  it('never scales a small photo up', () => {
    expect(fitWithin(300, 200)).toEqual({ width: 300, height: 200 });
  });
});

describe('isUploadedPhoto', () => {
  it('tells a device-kept photo from a shop photo', () => {
    expect(isUploadedPhoto('data:image/jpeg;base64,AAAA')).toBe(true);
    expect(isUploadedPhoto('https://cdn-images.farfetch-contents.com/a.jpg')).toBe(false);
    expect(isUploadedPhoto(undefined)).toBe(false);
  });
});

describe('shrinkPhoto', () => {
  it('refuses files that are not photos, or too large, with a reader-facing message', async () => {
    await expect(shrinkPhoto(new File(['x'], 'notes.txt', { type: 'text/plain' }))).rejects.toThrow('Choose a photo');
    const big = new File(['x'], 'big.jpg', { type: 'image/jpeg' });
    Object.defineProperty(big, 'size', { value: 21 * 1024 * 1024 });
    await expect(shrinkPhoto(big)).rejects.toThrow('over 20 MB');
  });
});

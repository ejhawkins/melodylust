import { describe, expect, it } from 'vitest';
import saved from '@/data/show-notes.json';
import { lookName, lookWords, runLines } from './look-words';
import { readStoredShowNotes } from './show-notes';
import { pieceTitle } from './want-posters';

describe('look cards', () => {
  it('sets the garment big and leaves the rest of the phrase around it', () => {
    expect(lookWords('balloon sleeves')).toEqual({ before: ['balloon'], word: 'sleeves', after: '' });
    expect(lookWords('straight tunic tops over narrow trousers')).toEqual({ before: ['straight', 'tunic'], word: 'tops', after: 'over narrow trousers' });
    expect(lookWords('1970s tailored flares puddling over shoes')).toEqual({ before: ['1970s', 'tailored'], word: 'flares', after: 'puddling over shoes' });
    expect(lookWords('capes and opera coats').word).toBe('coats');
    expect(lookWords('')).toEqual({ before: [], word: '', after: '' });
  });

  it('names a look by its garment, so the Want List never cuts to the wrong words', () => {
    expect(lookName('straight tunic tops over narrow trousers')).toBe('Straight tunic tops');
    expect(pieceTitle(lookName('1970s tailored flares puddling over shoes'))).toBe('1970s tailored flares');
    for (const value of Object.values(saved)) for (const phrase of value.silhouettes) expect(pieceTitle(lookName(phrase)).toLowerCase()).toContain(lookWords(phrase).word.toLowerCase());
  });

  it('shares a long phrase over a few lines without losing or moving a word', () => {
    expect(runLines(['sweeping'], 3)).toEqual(['sweeping']);
    expect(runLines(['sculptural', 'cocoon', 'cuts', 'and', 'exaggerated', 'square'], 3)).toEqual(['sculptural', 'cocoon cuts and', 'exaggerated square']);
  });

  it('keeps every saved silhouette word for word', () => {
    for (const value of Object.values(saved)) {
      const notes = readStoredShowNotes(value);
      expect(notes).not.toBeNull();
      for (const phrase of notes!.silhouettes) {
        const { before, word, after } = lookWords(phrase);
        expect([...runLines(before, 3), word, after].filter(Boolean).join(' ')).toBe(phrase);
        expect(word).toMatch(/^\p{L}[\p{L}'’-]+$/u);
      }
    }
  });
});

import { afterEach, expect, it, vi } from 'vitest';
import { readSavedNotes, toggleSavedNote } from './saved-notes';

const note = { id: 'n1', title: 'The coat got braver', by: 'Ama' };
afterEach(() => { vi.restoreAllMocks(); window.localStorage.clear(); });

it('saves and removes a note on this device', () => {
  expect(toggleSavedNote(note)).toBe(true);
  expect(readSavedNotes()).toEqual([note]);
  expect(toggleSavedNote(note)).toBe(false);
  expect(readSavedNotes()).toEqual([]);
});
it('never claims a save the browser refused', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full'); });
  expect(toggleSavedNote(note)).toBeNull();
});
it('reads past anything broken', () => {
  window.localStorage.setItem('ml-saved-notes', '[{"id":1},null]'); expect(readSavedNotes()).toEqual([]);
  window.localStorage.setItem('ml-saved-notes', 'nope'); expect(readSavedNotes()).toEqual([]);
});

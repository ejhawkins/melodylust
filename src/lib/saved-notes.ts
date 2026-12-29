// Style Notes the reader has bookmarked to come back to. Kept on this device only, like the Want List, and separate from it:
// saving a note keeps the note, not the clothes or the song in it.
import { useEffect, useState } from "react";

export type SavedNote = { id: string; title: string; by: string };
const KEY = "ml-saved-notes", EVT = "ml-saved-notes-change";

export function readSavedNotes(): SavedNote[] {
  try {
    const kept: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(kept) ? kept.filter((n): n is SavedNote => typeof n?.id === "string" && typeof n?.title === "string" && typeof n?.by === "string") : [];
  } catch { return []; }
}

/** Saves or un-saves a note. Returns whether it is saved now, or null when the browser refused to keep the change. */
export function toggleSavedNote(note: SavedNote): boolean | null {
  const kept = readSavedNotes(), had = kept.some(n => n.id === note.id);
  try { window.localStorage.setItem(KEY, JSON.stringify(had ? kept.filter(n => n.id !== note.id) : [note, ...kept])); } catch { return null; }
  window.dispatchEvent(new Event(EVT));
  return !had;
}

export function useSavedNotes(): SavedNote[] {
  const [notes, setNotes] = useState<SavedNote[]>([]);
  useEffect(() => {
    const sync = () => setNotes(readSavedNotes());
    sync();
    window.addEventListener(EVT, sync); window.addEventListener("storage", sync);
    return () => { window.removeEventListener(EVT, sync); window.removeEventListener("storage", sync); };
  }, []);
  return notes;
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import { lookName } from './look-words';
import type { RunwaySong } from './runway-songs';
import { sameSong, type NewTrack } from './studio';
import { takeOffList, useWantList } from './want-songs';
import { addWish, readWishes, takeWish, type WishItem } from './wishlist';

// Runway Songs saves to the Want List. Before that it kept its own list of song ids under this key, which nothing else read.
const OLD_KEY = 'ml-runway-songs-saved';

const trackOf = (song: RunwaySong): NewTrack => ({ title: titleOf(song), artist: song.artist, spotify: song.spotifyUri.replace(/^spotify:track:/, '') });
const showOf = ({ house, season, year }: RunwaySong) => `${house} ${season} ${year}`.replace(/\s+/g, ' ');
const titleOf = ({ name, version }: RunwaySong) => (version ? `${name} (${version})` : name);

/** A runway song as the Want List keeps it, filed under the show it played at. */
export const runwayWish = (song: RunwaySong): Omit<WishItem, 'id'> => ({
  kind: 'song', name: titleOf(song), detail: song.artist, link: song.spotifyUrl, note: '',
  from: showOf(song),
});
/** One of a show's key looks as the Want List keeps it, in the words of its AI summary. */
export const lookWish = (song: RunwaySong, look: string): Omit<WishItem, 'id'> => ({
  kind: 'piece', name: lookName(look), detail: `${look.charAt(0).toUpperCase()}${look.slice(1)}. From an AI summary of the show.`, link: '', note: '', from: showOf(song),
});

function oldSaves(): string[] {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(OLD_KEY) ?? '[]');
    return Array.isArray(stored) ? stored.filter((id): id is string => typeof id === 'string') : [];
  } catch { return []; }
}

/** `song` is the queue's id, so the message goes when the song does; `about` is what was added or taken off. */
type Said = { song: string; about: string; text: string; failed?: boolean; undo?: () => void };

/** Which songs and key looks are on the Want List, the toggles that put them there or take them off, and what to say about the
 *  last change. */
export function useRunwayWants(songs: RunwaySong[]) {
  const items = useWantList();
  const [said, setSaid] = useState<Said | null>(null);

  // Songs saved the old way move over once; one that isn't in the queue today waits for a day it is.
  useEffect(() => {
    const ids = oldSaves();
    if (!ids.length) return;
    const left = ids.filter(id => {
      const song = songs.find(other => other.id === id);
      return !song || !keep(song);
    });
    try { if (left.length) window.localStorage.setItem(OLD_KEY, JSON.stringify(left)); else window.localStorage.removeItem(OLD_KEY); } catch { /* tried again next visit */ }
  }, [songs]);

  const wanted = useMemo(() => new Map(songs.flatMap(song => {
    const item = items.find(other => other.song && sameSong(other.song, trackOf(song)));
    return item ? [[song.id, item] as const] : [];
  })), [items, songs]);

  const toggle = useCallback((song: RunwaySong) => {
    const say = (text: string, more: Partial<Said> = {}) => setSaid({ song: song.id, about: song.name, text, ...more });
    const item = wanted.get(song.id);
    if (!item) {
      if (addWish(runwayWish(song))) say('Added to your Want List'); else say('This browser couldn’t save it', { failed: true });
      return;
    }
    const back = takeOffList(item);
    if (!back) { say('This browser couldn’t take it off', { failed: true }); return; }
    say('Taken off your Want List', { undo: () => (back() ? say('Back on your Want List') : say('This browser couldn’t put it back', { failed: true })) });
  }, [wanted]);

  /** The key looks of a song's show that are on the list, by their names there. */
  const looksOf = useCallback((song: RunwaySong): ReadonlySet<string> => {
    const show = showOf(song);
    return new Set(items.flatMap(item => (item.kind === 'piece' && item.from === show ? [item.name] : [])));
  }, [items]);

  // A look is one tap to put back, so taking it off needs no Undo.
  const toggleLook = useCallback((song: RunwaySong, look: string) => {
    const wish = lookWish(song, look);
    const say = (text: string, failed = false) => setSaid({ song: song.id, about: wish.name, text, failed });
    const had = readWishes().find(item => item.kind === wish.kind && item.name === wish.name && item.from === wish.from);
    if (had) { if (takeWish(had.id)) say('Taken off your Want List'); else say('This browser couldn’t take it off', true); return; }
    if (addWish(wish)) say('Added to your Want List'); else say('This browser couldn’t save it', true);
  }, []);

  return { wanted, said, toggle, looksOf, toggleLook };
}

/** True once the song is on the list, whether it was added now or was there already. */
function keep(song: RunwaySong) {
  const wish = runwayWish(song);
  return addWish(wish) || readWishes().some(item => item.kind === wish.kind && item.name === wish.name && item.from === wish.from);
}

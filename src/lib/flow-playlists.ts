import type { Genre } from "./genre-shapes";
import type { MixSong } from "./listening-room";
import type { FlowPlaylist } from "./playlist-flow";
import type { Playlist } from "./playlists";
import { RADIO_STATIONS } from "./radio-stations";
import { ERAS, type Era } from "./runway-radio";
import { playable, studioMix, type StudioState } from "./studio";

/** A real playlist in the room with the songs the player can play, in its own order. `source` is its id where it is kept. */
export type RoomPlaylist = Omit<FlowPlaylist, "songs"> & { kind: "mix" | "runway" | "own" | "studio" | "station"; source: string; songs: MixSong[]; dek?: string; /** A station's name without its year, for its cover. */ name?: string };

const EMPTY = "This playlist has no songs yet. Add one, then listen.";
const SILENT_SONGS = "None of these songs has a Spotify track, so there is nothing to play yet.";

/** Every playlist the room holds: the season's two, then the reader's own from the library and from My Songs. A season
 *  playlist with nothing in it isn't listed; a reader's own always is, and says why it can't play. */
export function flowPlaylists(mix: readonly MixSong[], runway: readonly MixSong[], own: readonly Playlist[], studio: StudioState): RoomPlaylist[] {
  const tracks = new Map(studio.tracks.map(t => [t.id, t]));
  const season: RoomPlaylist[] = [
    { id: "mix", kind: "mix", source: "mix", title: "The Autumn Mix", songs: [...mix], dek: "The season, scored." },
    { id: "runway", kind: "runway", source: "runway", title: "Runway Songs", songs: [...runway], dek: "What played at the shows." },
  ];
  return [
    ...season.filter(p => p.songs.length > 0),
    ...own.map((p): RoomPlaylist => {
      const songs = p.songs.flatMap(c => mix.filter(s => s.caption === c));
      return { id: `own-${p.id}`, kind: "own", source: p.id, title: p.name, songs, ...(songs.length ? {} : { why: EMPTY }) };
    }),
    ...studio.playlists.map((p): RoomPlaylist => {
      const songs = p.trackIds.flatMap(id => { const t = tracks.get(id); return (t && playable(t) && studioMix(t)) || []; });
      return { id: `studio-${p.id}`, kind: "studio", source: p.id, title: p.name, songs, ...(songs.length ? {} : { why: p.trackIds.length ? SILENT_SONGS : EMPTY }) };
    }),
  ];
}

/** Where each station is filed in the shape lexicon, which has no shape of its own for them. */
const STATION_GENRES: Record<string, readonly Genre[]> = { Mod: ["Rock", "R&B"], Punk: ["Rock"], "Post-Punk": ["Indie"], Grunge: ["Rock", "Indie"] };

/** The Runway Radio stations that have a checked recording to play, as playlists. */
export const stationPlaylists = (eras: readonly Era[] = ERAS): RoomPlaylist[] => eras.filter(e => e.tracks.length > 0).map(e => {
  const uniform = RADIO_STATIONS.find(s => s.name === e.name)?.uniform.slice(0, 3).map(u => u.toLowerCase());
  const genres = STATION_GENRES[e.name];
  return {
    id: `station-${e.name}`, kind: "station", source: e.name, title: e.label, name: e.name, station: true,
    songs: e.tracks.map(t => ({ caption: `${t.title} — ${t.artist}`, title: t.title, artist: t.artist, art: "", alt: t.show, link: t.link, ...(genres ? { genres } : {}) })),
    dek: `${e.place}.${uniform?.length ? ` The uniform: ${uniform.join(", ")}.` : ""}`,
  };
});

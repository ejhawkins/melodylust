// "Choose your soundtrack": what the Playlists tab says and offers at each moment. Choosing a playlist and hearing it are two
// separate acts, so this only reads the choice and what Spotify's player reports; nothing here starts a song.

/** What the room's one player is doing, as Spotify itself reports it. */
export type SoundPhase = "idle" | "starting" | "playing" | "paused" | "ended" | "stalled" | "failed";

/** The parts of the embed's report the phase is read from. */
type Report = { paused: boolean; positionMs: number; stalled: boolean; failed: boolean; starting: boolean; ended: boolean };

export function soundPhase(listening: boolean, report: Report): SoundPhase {
  if (!listening) return "idle";
  if (report.failed) return "failed";
  if (!report.paused) return "playing";
  if (report.stalled) return "stalled";
  if (report.starting) return "starting";
  return report.ended ? "ended" : "paused";
}

/** A playlist as the list shows it. `songs` counts the ones the player can play; `why` says what's wrong when that's none. */
export type FlowPlaylist = { id: string; title: string; songs: number; why?: string; /** A Runway Radio station: chosen in the centre, not listed with the playlists. */ station?: true };

export type FlowAct = { kind: "listen" | "pause" | "resume" | "retry"; label: string };
export type FlowStrip = {
  state: "browse" | "ready" | "loading" | "playing" | "paused" | "switching" | "unavailable" | "error";
  /** The playlist the strip is about, or null while none is chosen. */
  title: string | null;
  status: string;
  /** The one thing to press, or null when there is nothing that would work. */
  act: FlowAct | null;
  /** Offer the song in Spotify itself. */
  elsewhere: boolean;
};

const PROBLEM = {
  stalled: "Spotify didn’t start. Try again, or press play on Spotify’s own player in the bar below.",
  failed: "Spotify’s player didn’t load. Check your connection, then try again.",
} as const;
export const SILENT = "Sound is off in this app’s browser.";

const isSounding = (phase: SoundPhase) => phase === "playing" || phase === "paused" || phase === "starting";

/** The strip under the list. `current` is the playlist in the player, which stays where it is until another is asked for. */
export function flowStrip(chosen: FlowPlaylist | undefined, current: string | null, phase: SoundPhase, silent = false): FlowStrip {
  if (!chosen) return { state: "browse", title: null, status: "Select a playlist to begin.", act: null, elsewhere: false };
  const { title } = chosen;
  if (chosen.songs === 0) return { state: "unavailable", title, status: chosen.why ?? "Nothing in this playlist can play here yet.", act: null, elsewhere: false };
  if (silent) return { state: "unavailable", title, status: SILENT, act: null, elsewhere: true };
  if (chosen.id === current) {
    if (phase === "starting") return { state: "loading", title, status: "Starting playback…", act: null, elsewhere: false };
    if (phase === "playing") return { state: "playing", title, status: "Playing", act: { kind: "pause", label: "Pause" }, elsewhere: false };
    if (phase === "paused") return { state: "paused", title, status: "Paused", act: { kind: "resume", label: "Resume" }, elsewhere: false };
    if (phase === "stalled" || phase === "failed") return { state: "error", title, status: PROBLEM[phase], act: { kind: "retry", label: "Retry" }, elsewhere: true };
  }
  const other = chosen.id !== current && isSounding(phase);
  return { state: other ? "switching" : "ready", title, status: "Ready to play", act: { kind: "listen", label: other ? "Listen to this playlist" : "Listen to playlist" }, elsewhere: false };
}

/** The word under a title, or null for a playlist that is neither chosen nor in the player. */
export function rowStatus(id: string, chosen: string | null, current: string | null, phase: SoundPhase): string | null {
  if (id === current && phase === "playing") return "Playing";
  if (id === current && phase === "paused") return "Paused";
  return id === chosen ? "Selected" : null;
}

/** "Now playing: …", while something other than the chosen playlist is in the player. `song` names it when it isn't from a playlist. */
export function nowPlayingLine(chosen: string | null, current: FlowPlaylist | undefined, song: string, phase: SoundPhase): string | null {
  if ((phase !== "playing" && phase !== "paused") || (current && current.id === chosen)) return null;
  return `${phase === "paused" ? "Paused" : "Now playing"}: ${current?.title ?? song}`;
}

/** What a screen reader is told, or null when there is nothing new to say. A choice announces itself, and starting a song is
 *  only worth saying once it has started. */
export function announcement(title: string, phase: SoundPhase): string | null {
  if (phase === "playing") return `Playing: ${title}.`;
  if (phase === "paused") return `Paused: ${title}.`;
  return phase === "stalled" || phase === "failed" ? PROBLEM[phase] : null;
}

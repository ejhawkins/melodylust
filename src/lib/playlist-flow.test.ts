import { describe, expect, it } from "vitest";
import { announcement, flowStrip, nowPlayingLine, rowStatus, soundPhase, SILENT, type FlowPlaylist } from "./playlist-flow";
import { flowPlaylists } from "./flow-playlists";
import type { MixSong } from "./listening-room";

const mix: FlowPlaylist = { id: "mix", title: "The Autumn Mix", songs: 6 };
const runway: FlowPlaylist = { id: "runway", title: "Runway Songs", songs: 40 };
const still = { paused: true, positionMs: 0, stalled: false, failed: false, starting: false, ended: false };

describe("soundPhase", () => {
  it("says playing only once Spotify reports it", () => {
    expect(soundPhase(true, { ...still, starting: true })).toBe("starting");
    expect(soundPhase(true, { ...still, paused: false, starting: true })).toBe("playing");
  });
  it("tells a pause, an end and the two failures apart, and is idle until asked", () => {
    expect(soundPhase(true, { ...still, positionMs: 9 })).toBe("paused");
    expect(soundPhase(true, { ...still, ended: true })).toBe("ended");
    expect(soundPhase(true, { ...still, stalled: true })).toBe("stalled");
    expect(soundPhase(true, { ...still, failed: true })).toBe("failed");
    expect(soundPhase(false, { ...still, paused: false })).toBe("idle");
  });
});

describe("flowStrip", () => {
  it("offers nothing to press until a playlist is chosen", () => {
    expect(flowStrip(undefined, null, "idle")).toMatchObject({ state: "browse", status: "Select a playlist to begin.", act: null });
  });
  it("goes from ready to loading to playing to paused", () => {
    expect(flowStrip(mix, null, "idle")).toMatchObject({ state: "ready", status: "Ready to play", act: { kind: "listen", label: "Listen to playlist" } });
    expect(flowStrip(mix, "mix", "starting")).toMatchObject({ state: "loading", status: "Starting playback…", act: null });
    expect(flowStrip(mix, "mix", "playing")).toMatchObject({ state: "playing", act: { kind: "pause", label: "Pause" } });
    expect(flowStrip(mix, "mix", "paused")).toMatchObject({ state: "paused", act: { kind: "resume", label: "Resume" } });
    expect(flowStrip(mix, "mix", "ended")).toMatchObject({ state: "ready", act: { kind: "listen" } });
  });
  it("treats another playlist as chosen, never as playing", () => {
    expect(flowStrip(runway, "mix", "playing")).toMatchObject({ state: "switching", status: "Ready to play", act: { kind: "listen", label: "Listen to this playlist" } });
    expect(nowPlayingLine("runway", mix, "Bags", "playing")).toBe("Now playing: The Autumn Mix");
    expect(nowPlayingLine("mix", mix, "Bags", "playing")).toBeNull();
    expect(nowPlayingLine("mix", undefined, "Bags", "playing")).toBe("Now playing: Bags");
    expect(rowStatus("mix", "runway", "mix", "playing")).toBe("Playing");
    expect(rowStatus("runway", "runway", "mix", "playing")).toBe("Selected");
  });
  it("offers Retry and Spotify after a failure, and keeps a failure to its own playlist", () => {
    for (const phase of ["stalled", "failed"] as const) expect(flowStrip(mix, "mix", phase)).toMatchObject({ state: "error", act: { kind: "retry", label: "Retry" }, elsewhere: true });
    expect(flowStrip(runway, "mix", "failed")).toMatchObject({ state: "ready", act: { kind: "listen", label: "Listen to playlist" } });
  });
  it("explains a playlist that can't play instead of offering a dead button", () => {
    expect(flowStrip({ id: "x", title: "Mine", songs: 0, why: "No songs yet." }, null, "idle")).toMatchObject({ state: "unavailable", status: "No songs yet.", act: null, elsewhere: false });
    expect(flowStrip(mix, null, "idle", true)).toMatchObject({ state: "unavailable", status: SILENT, act: null, elsewhere: true });
  });
  it("announces what is worth hearing and stays quiet while a song starts", () => {
    expect(announcement("The Autumn Mix", "playing")).toBe("Playing: The Autumn Mix.");
    expect(announcement("The Autumn Mix", "starting")).toBeNull();
    expect(announcement("The Autumn Mix", "idle")).toBeNull();
  });
});

describe("flowPlaylists", () => {
  const song = (title: string): MixSong => ({ caption: `${title} — A`, title, artist: "A", art: "", alt: "", link: `https://open.spotify.com/track/${title}` });
  const studio = { saved: [], tracks: [{ id: "t1", title: "One", artist: "A", spotify: "one" }, { id: "t2", title: "Two", artist: "A" }], playlists: [{ id: "s", name: "Late", trackIds: ["t2", "t1", "gone"], at: 1 }, { id: "q", name: "Quiet", trackIds: ["t2"], at: 2 }] };
  it("lists only playlists that exist, by their own names, with the songs that can play", () => {
    const lists = flowPlaylists([song("a"), song("b")], [], [{ id: "p", name: "Mine", songs: ["b — A"], at: 1 }, { id: "e", name: "Empty", songs: [], at: 2 }], studio);
    expect(lists.map(p => [p.id, p.title, p.songs.length])).toEqual([["mix", "The Autumn Mix", 2], ["own-p", "Mine", 1], ["own-e", "Empty", 0], ["studio-s", "Late", 1], ["studio-q", "Quiet", 0]]);
    expect(lists.filter(p => p.why).map(p => p.title)).toEqual(["Empty", "Quiet"]);
  });
  it("is empty when nothing has been made", () => {
    expect(flowPlaylists([], [], [], { saved: [], tracks: [], playlists: [] })).toEqual([]);
  });
});

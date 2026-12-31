import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { featuring, ListenStage } from "./ListenStage";
import { stationPlaylists, type RoomPlaylist } from "@/lib/flow-playlists";
import { copyPlaylist, readStudio } from "@/lib/studio";
import type { MixSong } from "@/lib/listening-room";
import type { SoundPhase } from "@/lib/playlist-flow";

vi.mock("@/lib/album-art", async original => ({ ...(await original<object>()), useAlbumArt: () => null }));
vi.mock("@tanstack/react-router", () => ({ Link: ({ to, children, ...rest }: { to: string; children: React.ReactNode }) => <a href={to} {...rest}>{children}</a> }));

const song = (title: string, artist: string, n: string): MixSong => ({ caption: `${title} — ${artist}`, title, artist, art: "", alt: "", link: `https://open.spotify.com/track/${n.repeat(22)}` });
const MIX: RoomPlaylist = { id: "mix", kind: "mix", source: "mix", title: "The Autumn Mix", dek: "The season, scored.", songs: [{ ...song("Bags", "Clairo", "a"), genres: ["Pop"] }, { ...song("Lucky", "BIA", "b"), genres: ["Hip-Hop"] }, { ...song("Nite", "Wale", "c"), genres: ["Pop"] }, song("Day", "ADÉLA", "d")] };
const LONG: RoomPlaylist = { id: "runway", kind: "runway", source: "runway", title: "Runway Songs", songs: Array.from({ length: 11 }, (_, i) => song(`Song ${i + 1}`, "Artist", String.fromCharCode(101 + i))) };
const EMPTY: RoomPlaylist = { id: "own-e", kind: "own", source: "e", title: "Mine", songs: [], why: "This playlist has no songs yet." };
const onAct = vi.fn(), onPlaySong = vi.fn(), onShuffle = vi.fn(), onEdit = vi.fn();
const STATIONS = stationPlaylists();

function Stage({ start = null, current = null, phase = "idle", at = MIX.songs[0]!, compact = false }: { compact?: boolean; start?: string | null; current?: string | null; phase?: SoundPhase; at?: MixSong }) {
  const [chosen, setChosen] = useState<string | null>(start);
  return <ListenStage playlists={[MIX, LONG, EMPTY]} stations={STATIONS} chosen={chosen} onChoose={setChosen} song={at} current={current} phase={phase} silent={false} onAct={onAct} onPlaySong={onPlaySong} onShuffle={onShuffle} onEdit={onEdit} compact={compact} />;
}
const quiet = () => { expect(onAct).not.toHaveBeenCalled(); expect(onPlaySong).not.toHaveBeenCalled(); expect(onShuffle).not.toHaveBeenCalled(); };

describe("Playlist home and a playlist's page", () => {
  beforeEach(() => { localStorage.clear(); vi.clearAllMocks(); });
  afterEach(cleanup);

  it("leads with the season's playlist and its own artists", () => {
    render(<Stage />);
    expect(screen.getByText("Featuring Clairo, BIA, Wale and more")).toBeVisible();
    expect(featuring([MIX.songs[0]!, MIX.songs[1]!])).toBe("Clairo and BIA");
    fireEvent.click(screen.getByRole("button", { name: "Listen to The Autumn Mix" }));
    expect(onAct).toHaveBeenCalledWith("listen", "mix");
  });

  it("opens a playlist or a station without a sound, and hands its page the focus", () => {
    render(<Stage />);
    fireEvent.click(screen.getByRole("button", { name: "The Autumn Mix" }));
    expect(screen.getByRole("heading", { name: "The Autumn Mix" })).toHaveFocus();
    fireEvent.click(screen.getByRole("button", { name: "Playlist home" }));
    fireEvent.click(screen.getByRole("button", { name: /Post-Punk ’79/ }));
    expect(screen.getByRole("button", { name: "Play Transmission by Joy Division" })).toBeVisible();
    quiet();
  });

  it("on phones, leaves the lead to the list above and still leads back to every station", () => {
    render(<Stage compact />);
    expect(screen.queryByRole("button", { name: "Listen to The Autumn Mix" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Punk ’77/ }));
    fireEvent.click(screen.getByRole("button", { name: "Playlist home" }));
    expect(screen.getByRole("heading", { name: "Stations from Runway Radio" })).toHaveFocus();
    expect(screen.getByRole("button", { name: /Mod ’64/ })).toBeVisible();
    quiet();
  });

  it("sends a reader's own playlist to where its songs are added, and only their own", () => {
    render(<Stage start="own-e" />);
    fireEvent.click(screen.getByRole("button", { name: "Edit songs" }));
    expect(onEdit).toHaveBeenCalledWith("e");
    fireEvent.click(screen.getByRole("button", { name: "Playlist home" }));
    fireEvent.click(screen.getByRole("button", { name: "The Autumn Mix" }));
    expect(screen.queryByRole("button", { name: "Edit songs" })).toBeNull();
  });

  it("names the lead's shape from its genres, and the playing song's own shape while it plays", () => {
    const { rerender } = render(<Stage />);
    expect(screen.getByText("The hook and the block")).toBeVisible();
    expect(screen.getByText(/Pop and Hip-Hop, in one shape\./)).toBeVisible();
    rerender(<Stage current="mix" phase="playing" at={MIX.songs[1]!} />);
    expect(screen.getByText("The block")).toBeVisible();
    rerender(<Stage current="mix" phase="paused" at={MIX.songs[1]!} />);
    expect(screen.getByText("The hook and the block")).toBeVisible();
  });

  it("gives no shape to songs with no genre on file", () => {
    render(<Stage start="runway" />);
    expect(document.querySelector(".lex-form")).toBeNull();
    expect(document.querySelector(".ps-shape-note")).toBeNull();
  });

  it("offers only stations with a checked recording", () => {
    expect(STATIONS.length).toBeGreaterThan(0);
    for (const s of STATIONS) for (const t of s.songs) expect(t.link).toMatch(/^https:\/\/open\.spotify\.com\/track\/[A-Za-z0-9]{22}$/);
  });

  it("plays the song pressed, and pauses the one already playing", () => {
    render(<Stage start="mix" current="mix" phase="playing" />);
    fireEvent.click(screen.getByRole("button", { name: "Play Lucky by BIA" }));
    expect(onPlaySong).toHaveBeenCalledWith("mix", 1);
    fireEvent.click(screen.getByRole("button", { name: "Pause Bags by Clairo" }));
    expect(onAct).toHaveBeenCalledWith("pause", "mix");
  });

  it("marks a song only on the playlist that is playing", () => {
    render(<Stage start="mix" current="runway" phase="playing" />);
    expect(screen.queryByRole("button", { name: /^Pause/ })).toBeNull();
  });

  it("opens a long playlist with eight songs, then all of them", () => {
    render(<Stage start="runway" />);
    const songs = () => within(document.querySelector<HTMLElement>(".ps-songs")!).getAllByRole("listitem");
    expect(songs()).toHaveLength(8);
    fireEvent.click(screen.getByRole("button", { name: "Show all 11 songs" }));
    expect(songs()).toHaveLength(11);
  });

  it("saves a song to My Songs and makes a real copy of a playlist, neither making a sound", () => {
    render(<Stage start="mix" />);
    fireEvent.click(screen.getByRole("button", { name: "Save Bags to My Songs" }));
    expect(screen.getByRole("button", { name: "Bags is in My Songs" })).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(screen.getByRole("button", { name: "Make a copy" }));
    expect(screen.getByRole("status")).toHaveTextContent("Copied as “The Autumn Mix, my copy”.");
    const made = readStudio().playlists[0]!;
    expect(made.trackIds.map(id => readStudio().tracks.find(t => t.id === id)?.title)).toEqual(["Bags", "Lucky", "Nite", "Day"]);
    expect(copyPlaylist("The Autumn Mix", MIX.songs)?.name).toBe("The Autumn Mix, my copy 2");
    quiet();
  });

  it("explains an empty playlist and offers only the way back and the way to add songs", () => {
    render(<Stage start="own-e" />);
    expect(screen.getByText("This playlist has no songs yet.")).toBeVisible();
    expect(screen.getAllByRole("button").map(b => b.textContent)).toEqual(["Playlist home", "Edit songs"]);
  });
});

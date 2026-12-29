import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CATALOG, createStudioPlaylist, readStudio, saveSong, setInPlaylist } from "@/lib/studio";

const searchSongs = vi.fn(), artist = vi.fn();
vi.mock("@/lib/song-search.functions", () => ({ searchSongs }));
vi.mock("@/lib/spotify-track.functions", () => ({ getSpotifyArtist: artist }));
vi.mock("@/lib/song-cover.functions", () => ({ MAX_COVERS: 20, getSongCovers: async () => [] }));
vi.mock("@/lib/ai-playlist.functions", () => ({ generateAIPlaylist: vi.fn() }));
const { ListenStudio } = await import("./ListenStudio");

const ivy = CATALOG.find(t => t.id === "c10")!;
const onPlay = vi.fn();
Element.prototype.scrollIntoView = vi.fn(); // jsdom has no layout to scroll
beforeEach(() => { localStorage.clear(); onPlay.mockClear(); searchSongs.mockReset().mockResolvedValue({ status: "ok", songs: [] }); artist.mockReset().mockResolvedValue({ artist: "Tyla" }); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const openMenu = async (title: string) => { const b = button(`More for ${title}`); b.focus(); fireEvent.keyDown(b, { key: "Enter" }); return screen.findByRole("menu"); };
const find = async (words: string) => { fireEvent.change(screen.getByLabelText("Song or artist"), { target: { value: words } }); fireEvent.click(button("Search")); };

it("saves a first song without a playlist or any sound, and undoes it", async () => {
  render(<ListenStudio onPlay={onPlay} />);
  expect(screen.getByRole("heading", { name: /Your favourites/ })).toBeInTheDocument();
  fireEvent.click(button("Add your first song"));
  await find("ivy");
  fireEvent.click(await screen.findByRole("button", { name: "Save Ivy by Frank Ocean" }));
  expect(screen.getByText("Saved to your songs")).toBeInTheDocument();
  expect(button("Ivy is saved")).toBeInTheDocument();
  expect(readStudio()).toMatchObject({ saved: [{ id: "c10" }], playlists: [] });
  fireEvent.click(button("Undo"));
  expect(readStudio().saved).toEqual([]);
  expect(onPlay).not.toHaveBeenCalled();
});

it("says a song is already there and goes to it", async () => {
  saveSong(ivy);
  render(<ListenStudio onPlay={onPlay} />);
  fireEvent.click(button("Add a song"));
  await find("ivy");
  expect(await screen.findByText("Already in your songs")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /^Save Ivy/ })).toBeNull();
  fireEvent.click(button("View Ivy in your songs"));
  await waitFor(() => expect(document.activeElement).toHaveAttribute("data-song", "c10"));
});

it("never says saved when the browser wouldn't keep it, and holds on to the search", async () => {
  render(<ListenStudio onPlay={onPlay} />);
  fireEvent.click(button("Add a song"));
  await find("ivy");
  const save = await screen.findByRole("button", { name: "Save Ivy by Frank Ocean" });
  const full = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("full"); });
  fireEvent.click(save);
  expect(screen.getByText(/Couldn’t save “Ivy”/)).toBeInTheDocument();
  expect(screen.queryByText("Saved to your songs")).toBeNull();
  expect(screen.getByLabelText("Song or artist")).toHaveValue("ivy");
  full.mockRestore();
  fireEvent.click(button("Try again"));
  expect(screen.getByText("Saved to your songs")).toBeInTheDocument();
});

it("tells no match from the search being down", async () => {
  render(<ListenStudio onPlay={onPlay} />);
  fireEvent.click(button("Add a song"));
  await find("zzzz");
  expect(await screen.findByText("Could not find this song.")).toBeInTheDocument();
  searchSongs.mockResolvedValue({ status: "unavailable" });
  fireEvent.click(button("Try again"));
  expect(await screen.findByText(/Apple Music isn’t answering/)).toBeInTheDocument();
  fireEvent.click(button("Add title and artist manually"));
  expect(screen.getByLabelText("Song title")).toHaveValue("zzzz");
});

it("shows a pasted track before saving it, and sends an album to the list importer", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ title: "Water" }))));
  render(<ListenStudio onPlay={onPlay} />);
  fireEvent.click(button("Add a song"));
  fireEvent.click(button("Paste link"));
  const field = screen.getByLabelText("Spotify track link");
  fireEvent.change(field, { target: { value: "https://open.spotify.com/album/3mH6qwIy9crq0I9YQbOuDf" } });
  fireEvent.click(button("Find song"));
  expect(screen.getByRole("alert")).toHaveTextContent(/opens an album/);
  fireEvent.change(field, { target: { value: "https://open.spotify.com/track/5aIVCx5tnk0ntmdiinnYvw" } });
  fireEvent.click(button("Find song"));
  const save = await screen.findByRole("button", { name: "Save Water by Tyla" });
  expect(readStudio().saved).toEqual([]);
  fireEvent.click(save);
  expect(readStudio().saved).toHaveLength(1);
});

it("changes playlists only when Add to selected is pressed", async () => {
  saveSong(ivy);
  const late = createStudioPlaylist("Late Night")!, notes = createStudioPlaylist("Runway Notes")!;
  setInPlaylist(notes.id, "c10", true);
  render(<ListenStudio onPlay={onPlay} />);
  fireEvent.click(within(await openMenu("Ivy")).getByRole("menuitem", { name: "Add to playlist" }));
  await screen.findByRole("dialog", { name: "Add to playlist" });
  expect(screen.getByRole("checkbox", { name: /Runway Notes/ })).toBeDisabled();
  expect(button("Add to selected")).toBeDisabled();
  fireEvent.click(screen.getByRole("checkbox", { name: "Late Night" }));
  expect(readStudio().playlists.find(p => p.id === late.id)?.trackIds).toEqual([]);
  fireEvent.click(button("Add to selected"));
  expect(readStudio().playlists.find(p => p.id === late.id)?.trackIds).toEqual(["c10"]);
  expect(onPlay).not.toHaveBeenCalled();
});

it("keeps focus in the sheet underneath after adding a song to a playlist from it", async () => {
  createStudioPlaylist("Late Night");
  render(<ListenStudio onPlay={onPlay} />);
  fireEvent.click(button("Add a song"));
  await find("ivy");
  fireEvent.click(await screen.findByRole("button", { name: "Save Ivy by Frank Ocean" }));
  fireEvent.click(button("Add to playlist"));
  fireEvent.click(await screen.findByRole("checkbox", { name: "Late Night" }));
  fireEvent.click(button("Add to selected"));
  const under = await screen.findByRole("dialog", { name: "Add a song" });
  expect(within(under).getByText("Added “Ivy” to Late Night")).toBeInTheDocument();
  await waitFor(() => expect(under.contains(document.activeElement)).toBe(true));
});

it("asks before a removed song leaves its playlists", async () => {
  saveSong(ivy);
  const late = createStudioPlaylist("Late Night")!;
  setInPlaylist(late.id, "c10", true);
  render(<ListenStudio onPlay={onPlay} />);
  fireEvent.click(within(await openMenu("Ivy")).getByRole("menuitem", { name: "Remove from saved songs" }));
  expect(await screen.findByText(/is also in Late Night/)).toBeInTheDocument();
  expect(readStudio().saved).toHaveLength(1);
  fireEvent.click(button("Remove"));
  expect(readStudio()).toMatchObject({ saved: [], playlists: [{ trackIds: ["c10"] }] });
  fireEvent.click(button("Undo"));
  expect(readStudio().saved).toHaveLength(1);
});

it("plays only on Play, and says a song is in the player without claiming it is playing", () => {
  saveSong(ivy);
  const { rerender } = render(<ListenStudio onPlay={onPlay} />);
  fireEvent.click(button("Play Ivy by Frank Ocean"));
  expect(onPlay).toHaveBeenCalledWith([expect.objectContaining({ title: "Ivy" })], 0);
  rerender(<ListenStudio onPlay={onPlay} nowPlaying="Ivy — Frank Ocean" />);
  expect(button("Ivy is in the player")).toBeInTheDocument();
  expect(screen.queryByText(/^(Playing|Paused)$/)).toBeNull();
});

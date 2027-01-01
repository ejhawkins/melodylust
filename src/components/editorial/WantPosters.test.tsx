import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SAMPLE_WISH } from "@/lib/featured-note";
import { CATALOG, readStudio, saveSong } from "@/lib/studio";
import { addWish } from "@/lib/wishlist";

vi.mock("@/lib/melodylust.functions", () => ({ searchTrackedEditorialEvidence: vi.fn() }));
const searchSongs = vi.fn();
vi.mock("@/lib/song-search.functions", () => ({ searchSongs }));
vi.mock("@/lib/spotify-track.functions", () => ({ getSpotifyArtist: vi.fn() }));
const playback = { paused: true, positionMs: 0, durationMs: 0, stalled: false, failed: false };
const toggle = vi.fn(() => true), loaded = vi.fn();
vi.mock("@/lib/spotify-embed", () => ({ useSpotifyEmbed: (uri: string | null) => { loaded(uri); return { host: { current: null }, playback, toggle, seek: vi.fn() }; } }));
Element.prototype.scrollIntoView = vi.fn(); // jsdom has no layout to scroll
const { EditorialPlayer, ListPlayerContext } = await import("./EditorialPlayer");
const { Wishlist } = await import("@/components/Wishlist");

const stored = () => JSON.parse(window.localStorage.getItem("ml-wishlist") ?? "[]") as { kind: string; name: string; note: string; image?: string }[];
const board = (name: string) => screen.getByRole("region", { name });
const save = (kind: "piece" | "song", name: string, more = {}) => act(() => { addWish({ kind, name, detail: "", link: "", note: "", ...more }); });

describe("Want List and Play List posters", () => {
  beforeEach(() => { window.localStorage.clear(); render(<Wishlist sample={SAMPLE_WISH} posters />); });
  afterEach(cleanup);

  it("adds fashion to the Want List and music to the Play List", () => {
    fireEvent.change(screen.getByLabelText("What do you want?"), { target: { value: "silver trench coat" } });
    fireEvent.submit(screen.getByLabelText("What do you want?"));
    save("song", "Work Bitch");
    expect(stored().map(item => [item.kind, item.name])).toEqual([["piece", "silver trench coat"], ["song", "Work Bitch"]]);
    expect(within(board("Want List")).getByRole("button", { name: "silver trench coat" })).toBeInTheDocument();
    expect(within(board("Want List")).queryByRole("button", { name: "Work Bitch" })).toBeNull();
    expect(within(board("Play List")).getByRole("button", { name: "Work Bitch" })).toBeInTheDocument();
  });

  it("shows what is already saved, latest standing first, and never a photo", () => {
    save("piece", "Wool coat"); save("piece", "Red shoe", { image: "https://cdn-images.farfetch-contents.com/1.jpg" });
    const list = within(board("Want List")).getByRole("list", { name: "Your Want List" });
    expect(within(list).getAllByRole("button").map(line => [line.getAttribute("aria-label"), line.getAttribute("aria-pressed")])).toEqual([["Red shoe", "true"], ["Wool coat", "false"]]);
    expect(within(board("Want List")).queryAllByRole("img")).toHaveLength(0);
  });

  it("says so when a piece is already listed", () => {
    save("piece", "Wool coat");
    fireEvent.change(screen.getByLabelText("What do you want?"), { target: { value: "Wool coat" } });
    fireEvent.submit(screen.getByLabelText("What do you want?"));
    expect(screen.getByText("Wool coat is already on your Want List.")).toBeInTheDocument();
    expect(stored()).toHaveLength(1);
  });

  it("keeps a note with its piece and shows it in the square", () => {
    save("piece", "Wool coat");
    fireEvent.blur(screen.getByLabelText("Your note on Wool coat"), { target: { value: "Size 8, belted" } });
    expect(stored()[0]!.note).toBe("Size 8, belted");
    expect(within(screen.getByRole("list", { name: "Your pieces, one square each" })).getByText("Size 8, belted")).toBeInTheDocument();
  });

  it("names the designer, season and year on a runway look's square", () => {
    save("piece", "Balloon sleeves", { from: "Loewe Spring/Summer 2021" });
    save("piece", "Wool coat");
    const squares = within(screen.getByRole("list", { name: "Your pieces, one square each" })).getAllByRole("listitem");
    expect(squares.map(square => square.querySelector(".wp-show")?.textContent ?? null)).toEqual([null, "Loewe Spring/Summer 2021"]);
  });

  it("takes only the standing piece off, and keeps the rest", async () => {
    save("piece", "Wool coat"); save("piece", "Red shoe"); save("song", "Work Bitch");
    fireEvent.click(within(board("Want List")).getByRole("button", { name: "Wool coat" }));
    fireEvent.click(screen.getByRole("button", { name: "Take Wool coat off the list" }));
    await waitFor(() => expect(stored().map(item => item.name)).toEqual(["Red shoe", "Work Bitch"]));
  });

  it("opens with the labelled sample, which can be kept", () => {
    expect(within(board("Want List")).getByText("Sample piece")).toBeInTheDocument();
    expect(stored()).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: `Keep the sample ${SAMPLE_WISH.name} on your Want List` }));
    expect(stored().map(item => item.name)).toEqual([SAMPLE_WISH.name]);
  });

  it("holds the latest eight until asked for all", () => {
    for (let n = 1; n <= 10; n++) save("piece", `Coat ${n}`);
    const lines = () => within(within(board("Want List")).getByRole("list", { name: "Your Want List" })).getAllByRole("button");
    expect(lines()).toHaveLength(8);
    fireEvent.click(screen.getByRole("button", { name: "Show all 10" }));
    expect(lines()).toHaveLength(10);
  });
});

describe("songs on the Play List", () => {
  const page = () => <EditorialPlayer><Wishlist posters /></EditorialPlayer>;
  const songs = () => within(within(board("Play List")).getByRole("list", { name: "Your Play List" })).queryAllByRole("button").map(line => line.getAttribute("aria-label"));
  const ask = (words: string) => { const field = screen.getByLabelText("What do you want to hear?"); fireEvent.change(field, { target: { value: words } }); fireEvent.submit(field); };
  const ivy = CATALOG.find(t => t.id === "c10")!;
  beforeEach(() => { window.localStorage.clear(); searchSongs.mockReset().mockResolvedValue({ status: "ok", songs: [] }); toggle.mockClear(); loaded.mockClear(); Object.assign(playback, { paused: true, positionMs: 0 }); });
  afterEach(cleanup);

  it("looks up what was typed, and stands the saved song up as a poster without playing it", async () => {
    render(page());
    ask("ivy");
    fireEvent.click(await screen.findByRole("button", { name: "Save Ivy by Frank Ocean" }));
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    await waitFor(() => expect(songs()).toEqual(["Ivy"]));
    expect(screen.getByText("Saved to your songs")).toBeInTheDocument();
    expect(screen.queryByLabelText("Artist 1")).toBeNull(); // My Songs stands in for the typed rotation
    expect(document.querySelectorAll(".ms-row")).toHaveLength(1);
    expect(toggle).not.toHaveBeenCalled();
  });

  it("goes to the poster of a song that is already here", async () => {
    saveSong(ivy); addWish({ kind: "song", name: "Work Bitch", detail: "Britney Spears", link: "", note: "" });
    render(page());
    ask("ivy");
    fireEvent.click(await screen.findByRole("button", { name: "View Ivy in your songs" }));
    await waitFor(() => expect(document.activeElement).toHaveAttribute("aria-label", "Ivy"));
    expect(document.activeElement).toHaveAttribute("aria-pressed", "true");
  });

  it("plays the standing song in the page's player and says only what the player reports", () => {
    saveSong(ivy);
    const view = render(page());
    fireEvent.click(screen.getByRole("button", { name: "Play Ivy" }));
    expect(loaded).toHaveBeenLastCalledWith(`spotify:track:${ivy.spotify}`);
    expect(toggle).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Playing")).toBeNull();
    Object.assign(playback, { paused: false, positionMs: 900 }); view.rerender(page());
    expect(screen.getAllByText("Playing")).toHaveLength(2); // the poster and its row in My Songs agree
    fireEvent.click(screen.getAllByRole("button", { name: "Pause Ivy" })[0]!);
    expect(toggle).toHaveBeenCalledTimes(2);
  });

  it("plays through the player a page lends it, as the Listening Room does", () => {
    saveSong(ivy);
    const lent = { track: { title: "", artist: "", link: "", house: "", show: "" }, playing: false, positionMs: 0, toggle: vi.fn(), playList: vi.fn() };
    const room = (player: typeof lent) => <ListPlayerContext value={player}><Wishlist posters /></ListPlayerContext>;
    const view = render(room(lent));
    expect(screen.queryByText("In the player")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Play Ivy" }));
    expect(lent.playList).toHaveBeenCalledWith([expect.objectContaining({ title: "Ivy", link: `https://open.spotify.com/track/${ivy.spotify}` })], 0);
    view.rerender(room({ ...lent, playing: true, track: { ...lent.track, title: "Ivy", artist: ivy.artist, house: "My Songs", link: `https://open.spotify.com/track/${ivy.spotify}` } }));
    expect(screen.getAllByText("Playing")).toHaveLength(2);
    fireEvent.click(screen.getAllByRole("button", { name: "Pause Ivy" })[0]!);
    expect(lent.toggle).toHaveBeenCalledOnce();
  });

  it("takes a saved song off for good, and brings it back on Undo", async () => {
    saveSong(ivy);
    render(page());
    fireEvent.click(screen.getByRole("button", { name: "Take Ivy off the list" }));
    await waitFor(() => expect(readStudio().saved).toEqual([]));
    fireEvent.click(await screen.findByRole("button", { name: "Undo" }));
    expect(readStudio().saved).toHaveLength(1);
    expect(songs()).toEqual(["Ivy"]);
  });
});

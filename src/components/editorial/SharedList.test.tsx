import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { packList, type SharedItem } from "@/lib/shared-list";
import { clearWishlist, useWishlist } from "@/lib/wishlist";
import { SharedList } from "./SharedList";

const embed = vi.hoisted(() => ({ uri: null as string | null, toggle: vi.fn(() => true) }));
vi.mock("@/lib/spotify-embed", () => ({ useSpotifyEmbed: (uri: string | null) => { embed.uri = uri; return { host: { current: null }, playback: { paused: true, positionMs: 0, durationMs: 0, stalled: false, failed: false }, toggle: embed.toggle, restart: vi.fn(), seek: vi.fn() }; } }));
vi.mock("@tanstack/react-router", () => ({ Link: ({ to, params: _, children, ...rest }: { to: string; params?: unknown; children: ReactNode }) => <a {...rest} href={to}>{children}</a> }));
vi.mock("@/lib/album-art", async original => ({ ...(await original<typeof import("@/lib/album-art")>()), useAlbumArt: () => null }));

const apple = vi.hoisted(() => ({ covers: vi.fn(async (_: unknown): Promise<unknown[]> => [null]) }));
vi.mock("@/lib/song-cover.functions", () => ({ MAX_COVERS: 20, getSongCovers: apple.covers }));

const typed: SharedItem = { kind: "song", name: "Low Tide", detail: "Ana Vale", link: "" };
const bird: SharedItem = { kind: "song", name: "Bird Song", detail: "Lene Lovich", link: "https://open.spotify.com/track/7cUViSSu09qI9n6HGrmDby" };
const ivy: SharedItem = { kind: "song", name: "Ivy — Frank Ocean", detail: "", link: "https://open.spotify.com/track/2ZWlPOoWh0626oTaHrnl2a" };
const coat: SharedItem = { kind: "piece", name: "Red coat", detail: "Maison Example", link: "https://www.elle.com/a" };
const open = async (items: SharedItem[]) => { window.location.hash = await packList(items); render(<SharedList />); await screen.findByRole("heading", { level: 1 }); };
function Saved() { return <output>{useWishlist().map(w => w.name).join()}</output>; }
const title = () => screen.getByRole("heading", { level: 1 }).textContent;

beforeEach(() => { window.localStorage.clear(); clearWishlist(); embed.toggle.mockClear(); window.scrollTo = vi.fn() as typeof window.scrollTo; });
afterEach(cleanup);

it("opens on the first song that plays, and plays another when it is picked", async () => {
  await open([typed, bird, ivy, coat]);
  expect(title()).toBe("Bird Song");
  expect(embed.uri).toBe("spotify:track:7cUViSSu09qI9n6HGrmDby");
  expect(embed.toggle).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Play Ivy by Frank Ocean" }));
  expect(title()).toBe("Ivy");
  expect(embed.uri).toBe("spotify:track:2ZWlPOoWh0626oTaHrnl2a");
  expect(embed.toggle).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("link", { name: "Find Low Tide on Spotify" }).getAttribute("href")).toContain("/search/");
  expect(within(screen.getByRole("list", { name: "The clothes on the list" })).getByText("Red coat")).toBeTruthy();
});

it("offers no player for a song that was only typed in", async () => {
  await open([typed]);
  expect(title()).toBe("Low Tide");
  expect(embed.uri).toBeNull();
  expect(screen.queryByRole("button", { name: /^Play/ })).toBeNull();
  expect(screen.getByRole("link", { name: "Find it on Spotify" })).toBeTruthy();
});

it("finds the cover of a typed song, and links back to where it came from", async () => {
  apple.covers.mockResolvedValueOnce([{ art: "https://img.test/tide.jpg", link: "https://music.apple.com/tide", of: "Tides" }]);
  await open([bird, typed]);
  expect(apple.covers).toHaveBeenLastCalledWith({ data: { songs: [{ title: "Low Tide", artist: "Ana Vale" }] } });
  const row = await screen.findByRole("link", { name: "Hear Low Tide on Apple Music" });
  expect(row.getAttribute("href")).toBe("https://music.apple.com/tide");
  expect(row.querySelector("img")!.getAttribute("src")).toBe("https://img.test/tide.jpg");
});

it("puts a misspelled artist right, and plays the song when the site has it", async () => {
  apple.covers.mockResolvedValueOnce([{ art: "https://img.test/dance.jpg", link: "https://music.apple.com/dance", of: "DANCE...", meant: "Slayyyter" }]);
  await open([{ kind: "song", name: "Dance", detail: "Slayyter", link: "" }]);
  await vi.waitFor(() => expect(title()).toBe("DANCE..."));
  expect(document.querySelector('img[src="https://img.test/dance.jpg"]')).toBeNull(); // the track's own cover, not another record's
  expect(embed.uri).toBe("spotify:track:5rfOARz6QO73wPATyMtQQZ");
  expect(embed.toggle).not.toHaveBeenCalled();
});

it("shows clothes on their own, and saves the whole list without ever taking it off", async () => {
  await open([coat]);
  render(<Saved />);
  const saved = () => document.querySelector("output")!.textContent;
  expect(title()).toBe("1 piece");
  fireEvent.click(screen.getByRole("button", { name: "Save this list to your Want List" }));
  expect(saved()).toBe("Red coat");
  fireEvent.click(screen.getByRole("button", { name: "This list is on your Want List" }));
  expect(saved()).toBe("Red coat");
});

it("says so when the link is broken", async () => {
  window.location.hash = "nope";
  render(<SharedList />);
  expect(await screen.findByRole("heading", { name: "This link has no list in it" })).toBeTruthy();
});

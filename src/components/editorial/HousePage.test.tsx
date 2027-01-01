import { fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, expect, it, vi } from "vitest";
import { spotifyUri } from "@/lib/editorial-home";
import { houseById, houseQueue, songLink } from "@/lib/houses";
import { readLikes } from "@/lib/likes";
import { readWishes } from "@/lib/wishlist";
import { EditorialPlayer } from "./EditorialPlayer";
import { HousePage } from "./HousePage";

vi.mock("@tanstack/react-router", () => ({ Link: ({ to, children, ...rest }: { to: string; children: ReactNode }) => <a {...rest} href={to}>{children}</a> }));
const spotify = vi.hoisted(() => ({ uri: "" as string | null, paused: true, positionMs: 0 }));
vi.mock("@/lib/spotify-embed", async () => {
  const { useReducer } = await import("react");
  return { useSpotifyEmbed: (uri: string | null) => {
    const [, redraw] = useReducer((n: number) => n + 1, 0);
    if (spotify.uri !== uri) spotify.positionMs = 0;
    spotify.uri = uri;
    return { host: { current: null }, seek: () => {}, playback: { paused: spotify.paused, positionMs: spotify.positionMs, durationMs: 200000, stalled: false, failed: false },
      toggle: () => { spotify.paused = !spotify.paused; if (!spotify.paused) spotify.positionMs = 1000; redraw(); return true; } };
  } };
});
beforeEach(() => { localStorage.clear(); Object.assign(spotify, { uri: "", paused: true, positionMs: 0 }); });

const levis = houseById("levis")!;
const uriOf = (id: string) => spotifyUri(songLink(levis.songs.find(s => s.id === id)!));
const open = () => render(<EditorialPlayer queue={houseQueue(levis)}><HousePage house={levis} onSearch={() => {}} searchOpen={false} /></EditorialPlayer>);
const table = () => within(screen.getByRole("table", { name: "All songs" }));
const titles = () => table().getAllByRole("rowheader").map(cell => cell.textContent);
const choose = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

it("loads the house's own first song and plays nothing until asked", () => {
  open();
  expect(spotify).toMatchObject({ uri: uriOf("grapevine"), paused: true });
  fireEvent.click(screen.getByRole("button", { name: "Listen to house mix" }));
  expect(spotify).toMatchObject({ uri: uriOf("grapevine"), paused: false });
  fireEvent.click(screen.getByRole("button", { name: "Pause house mix" }));
  expect(spotify.paused).toBe(true);
});

it("plays a row's song, marks it, and pauses it from the same button", () => {
  open();
  fireEvent.click(table().getByRole("button", { name: "Play Flat Beat by Mr. Oizo" }));
  expect(spotify).toMatchObject({ uri: uriOf("flat-beat"), paused: false });
  expect(table().getByRole("rowheader", { name: "Flat Beat" }).closest("tr")!.getAttribute("data-sound")).toBe("playing");
  fireEvent.click(table().getByRole("button", { name: "Pause Flat Beat by Mr. Oizo" }));
  expect(spotify.paused).toBe(true);
});

it("narrows and orders the songs, and never leaves a year that has none", () => {
  open();
  expect(titles()).toHaveLength(levis.songs.length);
  choose("Decade:", "2000"); choose("Sort:", "title");
  expect(titles()).toEqual(["Before You Leave", "Crazy Beat", "Dirge"]);
  choose("Year:", "2001"); choose("Decade:", "1980");
  expect(titles()).toHaveLength(6);
  expect(spotify.paused).toBe(true);
});

it("offers no play button for a song that can't play, but still keeps it", () => {
  open(); choose("Year:", "1994");
  expect(table().queryByRole("button", { name: /^Play/ })).toBeNull();
  fireEvent.click(table().getByRole("button", { name: "Add Inside to the Want List" }));
  expect(readWishes()).toMatchObject([{ kind: "song", name: "Inside", detail: "Stiltskin", link: "", from: "Levi’s · Creek, 1994" }]);
  expect(table().getByRole("link", { name: /Inside is saved/ }).getAttribute("href")).toBe("/home#wishlist");
});

it("saves the house and lets it go", () => {
  open();
  fireEvent.click(screen.getByRole("button", { name: "Save house" }));
  expect(readLikes()).toMatchObject([{ kind: "house", key: "levis", title: "Levi’s" }]);
  fireEvent.click(screen.getByRole("button", { name: "House saved" }));
  expect(readLikes()).toEqual([]);
});

it("names a stylist for every film it lists", () => {
  open();
  fireEvent.mouseDown(screen.getByRole("tab", { name: "Runway & films" }));
  const films = within(screen.getByRole("region", { name: "The films, and who dressed them" })).getAllByRole("heading", { level: 3 }).map(h => h.textContent);
  expect(films).toEqual(["Backstory", "Launderette, with Beyoncé", "Launderette"]);
  expect(screen.getByText("Styled by Ray Petri")).toBeTruthy();
});

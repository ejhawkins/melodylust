import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, expect, it, vi } from "vitest";
import { resetSoundChoiceCache } from "@/lib/silent-mode";
import { knownSong } from "@/lib/song-page";
import { SharedSong } from "./SharedSong";

const embed = vi.hoisted(() => ({
  toggle: vi.fn(() => true), seek: vi.fn(), restart: vi.fn(), uri: null as string | null,
  playback: { paused: true, positionMs: 0, durationMs: 0, stalled: false, failed: false },
}));
vi.mock("@/lib/spotify-embed", () => ({ useSpotifyEmbed: (uri: string | null) => { embed.uri = uri; return { ...embed, host: { current: null } }; } }));
vi.mock("@tanstack/react-router", () => ({ Link: ({ to, params, children, ...rest }: { to: string; params?: { id: string }; children: ReactNode }) => <a {...rest} href={to.replace("$id", params?.id ?? "")}>{children}</a> }));

const LEAD = "75SqjGbzUnlQzytV5UzKER";
const ivy = { id: "2ZWlPOoWh0626oTaHrnl2a", title: "Ivy", artist: "Frank Ocean", art: null, url: "https://open.spotify.com/track/2ZWlPOoWh0626oTaHrnl2a" };
beforeEach(() => {
  window.localStorage.clear();
  resetSoundChoiceCache();
  embed.toggle.mockClear(); embed.seek.mockClear();
  embed.playback = { paused: true, positionMs: 0, durationMs: 0, stalled: false, failed: false };
});

it("tells a runway song's show, story and formula", () => {
  render(<SharedSong song={knownSong(LEAD)!} />);
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Madam Butterfly (Un Bel Dì Vedremo)");
  expect(screen.getAllByRole("heading", { level: 2 }).map(h => h.textContent)).toEqual(["Heard at Prada", "Wear the sound", "Listen elsewhere", "More runway"]);
  expect(screen.getByRole("list", { name: "What the show wore" }).children).toHaveLength(5);
  expect(screen.getByRole("link", { name: "Open Melody Lust" }).getAttribute("href")).toBe("/home");
});

it("claims no show for a song that never walked in one", () => {
  render(<SharedSong song={ivy} />);
  expect(screen.queryByText("Heard at")).toBeNull();
  expect(screen.queryByRole("list", { name: "What the show wore" })).toBeNull();
  expect(screen.getByRole("link", { name: /Spotify.*Opens the song/ }).getAttribute("href")).toBe(ivy.url);
});

it("plays, moves through the song, and lights up only while it sounds", () => {
  const { container, rerender } = render(<SharedSong song={ivy} />);
  expect(embed.uri).toBe(`spotify:track:${ivy.id}`);
  fireEvent.click(screen.getAllByRole("button", { name: "Play Ivy" })[0]!);
  expect(embed.toggle).toHaveBeenCalledTimes(1);
  expect(screen.getByText("Loading")).toBeTruthy();
  expect(container.querySelector(".sg")!.getAttribute("data-playing")).toBe("false");
  embed.playback = { paused: false, positionMs: 5000, durationMs: 30000, stalled: false, failed: false };
  rerender(<SharedSong song={ivy} />);
  expect(container.querySelector(".sg")!.getAttribute("data-playing")).toBe("true");
  const line = screen.getByRole("slider", { name: "Move through the song" });
  fireEvent.change(line, { target: { value: "20000" } });
  expect(embed.seek).not.toHaveBeenCalled(); // still held
  fireEvent.pointerUp(line);
  expect(embed.seek).toHaveBeenCalledWith(20000);
  embed.playback = { ...embed.playback, positionMs: 30000 };
  rerender(<SharedSong song={ivy} />);
  expect(container.querySelector(".sg")!.getAttribute("data-playing")).toBe("false");
});

it("saves the song to the Want List and takes it off again", () => {
  render(<SharedSong song={ivy} />);
  fireEvent.click(screen.getByRole("button", { name: "Save Ivy to your Want List" }));
  expect(JSON.parse(window.localStorage.getItem("ml-wishlist")!)).toMatchObject([{ kind: "song", name: "Ivy — Frank Ocean", link: ivy.url }]);
  fireEvent.click(screen.getByRole("button", { name: "Remove Ivy from your Want List" }));
  expect(JSON.parse(window.localStorage.getItem("ml-wishlist")!)).toEqual([]);
});

it("copies the song's own address when there is no share menu", async () => {
  const writeText = vi.fn(() => Promise.resolve());
  Object.defineProperty(window.navigator, "clipboard", { value: { writeText }, configurable: true });
  render(<SharedSong song={ivy} />);
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Share this" })); });
  expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/song/${ivy.id}`);
  await waitFor(() => expect(screen.getByRole("status").textContent).toBe("Link copied"));
  Reflect.deleteProperty(window.navigator, "clipboard");
});

it("stays silent in a social app's browser until the reader presses play", () => {
  const agent = vi.spyOn(window.navigator, "userAgent", "get").mockReturnValue("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 350.0.0.0");
  render(<SharedSong song={ivy} />);
  expect(embed.uri).toBeNull();
  fireEvent.click(screen.getAllByRole("button", { name: "Play Ivy" })[0]!);
  expect(embed.uri).toBe(`spotify:track:${ivy.id}`);
  agent.mockRestore();
});

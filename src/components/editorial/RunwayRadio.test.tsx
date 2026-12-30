import { act, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, expect, it, vi } from "vitest";
import { featureTrack, homeQueue, spotifyUri } from "@/lib/editorial-home";
import { ERAS } from "@/lib/runway-radio";
import { EditorialPlayer, PlayerDock, usePlayer, useRunwayPlayer } from "./EditorialPlayer";
import { RunwayRadio } from "./RunwayRadio";

vi.mock("@tanstack/react-router", () => ({ Link: ({ to, children, ...rest }: { to: string; children: ReactNode }) => <a {...rest} href={to}>{children}</a> }));

// A stand-in for the Spotify embed: it remembers what is loaded and whether it is playing, and lets a test end a track.
const spotify = vi.hoisted(() => ({ uri: "" as string | null, paused: true, positionMs: 0, failed: false, stalled: false, end: () => {}, redraw: () => {} }));
vi.mock("@/lib/spotify-embed", async () => {
  const { useReducer } = await import("react");
  return { useSpotifyEmbed: (uri: string | null, onEnded: () => void) => {
    const [, redraw] = useReducer((n: number) => n + 1, 0);
    if (spotify.uri !== uri) spotify.positionMs = 0;
    Object.assign(spotify, { uri, end: onEnded, redraw });
    return { host: { current: null }, seek: () => {}, playback: { paused: spotify.paused, positionMs: spotify.positionMs, durationMs: 200000, stalled: spotify.stalled, failed: spotify.failed },
      toggle: () => { if (spotify.failed) return false; spotify.paused = !spotify.paused; if (!spotify.paused) spotify.positionMs = 1000; redraw(); return true; } };
  } };
});
beforeEach(() => Object.assign(spotify, { uri: "", paused: true, positionMs: 0, failed: false, stalled: false }));

function Runway() {
  const { index, playing, play } = useRunwayPlayer();
  const { track } = usePlayer();
  return <><i data-testid="runway">{index}:{String(playing)}</i><i data-testid="track">{track.title}</i><button onClick={() => play(0)}>First runway track</button></>;
}
const open = (eras = ERAS) => render(<EditorialPlayer><RunwayRadio eras={eras} /><Runway /><PlayerDock /></EditorialPlayer>);
const status = () => screen.getByRole("status").textContent;
const era = (name: string) => screen.getByRole("button", { name });
const [mod, punk, postPunk] = ERAS;
/** The tuner with nothing checked for Mod or Punk. */
const QUIET = ERAS.map(e => e === mod || e === punk ? { ...e, tracks: [] } : e);

it("is headed Runway Radio however it is drawn, and keeps its way into the Radio room", () => {
  open();
  expect(screen.getByRole("heading", { name: "Runway Radio" })).toBeTruthy();
  expect(screen.getByRole("link", { name: /^Tune in/ }).getAttribute("href")).toBe("/radio");
  expect(status()).toBe("Ready to play");
});

it("changes the label and the playlist when an era is chosen, without starting any sound", () => {
  const { container } = open();
  const before = spotify.uri;
  fireEvent.click(era(mod!.label));
  expect(era(mod!.label).getAttribute("aria-pressed")).toBe("true");
  expect(era(postPunk!.label).getAttribute("aria-pressed")).toBe("false");
  expect(container.querySelector(".eh-radio-on")!.textContent).toBe("ModLondon ’64");
  fireEvent.click(screen.getByRole("button", { name: /Tune to the next era, Punk ’77/ }));
  expect(container.querySelector(".eh-radio-line")!.textContent).toBe("From Mod to Punk.");
  expect([spotify.uri, spotify.paused]).toEqual([before, true]);
});

it("stacks a two-word era on the tuner and still says its whole name", () => {
  const { container } = open();
  const name = () => container.querySelector(".eh-radio-on")!;
  expect(name().getAttribute("data-stacked")).toBe("true");
  expect([name().querySelector("b")!.firstChild!.textContent, name().querySelector("em")!.textContent]).toEqual(["Post", "Punk"]);
  expect(screen.getByRole("button", { name: /^Post-Punk, Manchester ’79/ })).toBeTruthy();
  fireEvent.click(era(punk!.label));
  expect(name().getAttribute("data-stacked")).toBe("false");
});

it("explains an era with no checked recording, and leaves the player alone", () => {
  open(QUIET);
  const before = spotify.uri;
  fireEvent.click(era(punk!.label));
  expect(status()).toBe("No audio yet");
  expect(screen.getByText(/haven’t verified any recordings for Punk ’77/)).toBeTruthy();
  const play = screen.getByRole("button", { name: "Nothing to play yet for Punk ’77" });
  expect(play.getAttribute("aria-disabled")).toBe("true");
  fireEvent.click(play);
  expect([spotify.uri, spotify.paused]).toEqual([before, true]);
});

it("plays, pauses and resumes the era through the shared player", () => {
  open();
  fireEvent.click(screen.getByRole("button", { name: "Play selected era, Post-Punk ’79" }));
  expect([spotify.uri, spotify.paused]).toEqual([spotifyUri(postPunk!.tracks[0]!.link), false]);
  expect(status()).toBe("Playing");
  expect(screen.getByRole("button", { name: "Pause Transmission", hidden: true })).toBeTruthy(); // the dock follows
  expect(screen.getByTestId("runway").textContent).toBe("0:false"); // and no runway sleeve claims the sound
  fireEvent.click(screen.getByRole("button", { name: "Pause Post-Punk ’79" }));
  expect([status(), spotify.paused]).toEqual(["Paused", true]);
  fireEvent.click(screen.getByRole("button", { name: "Play selected era, Post-Punk ’79" }));
  expect(status()).toBe("Playing");
});

it("has something to play in every era, and moves the sound when Play is pressed", () => {
  open();
  for (const e of ERAS) {
    fireEvent.click(era(e.label));
    expect(status()).toBe("Ready to play");
    fireEvent.click(screen.getByRole("button", { name: `Play selected era, ${e.label}` }));
    expect([status(), spotify.uri]).toEqual(["Playing", spotifyUri(e.tracks[0]!.link)]);
  }
});

it("walks the era's own records and comes back round", () => {
  open();
  fireEvent.click(screen.getByRole("button", { name: /^Play selected era/ }));
  const heard = postPunk!.tracks.map(() => { const t = screen.getByTestId("track").textContent; act(() => spotify.end()); return t; });
  expect(heard).toEqual(postPunk!.tracks.map(t => t.title));
  expect(screen.getByTestId("track").textContent).toBe(postPunk!.tracks[0]!.title);
  fireEvent.click(screen.getByRole("button", { name: "Next track", hidden: true }));
  expect(screen.getByTestId("track").textContent).toBe(postPunk!.tracks[1]!.title);
});

it("keeps playing while another era is looked at, and hands back to the runway queue", () => {
  open(QUIET);
  fireEvent.click(screen.getByRole("button", { name: /^Play selected era/ }));
  fireEvent.click(era(mod!.label));
  expect([status(), spotify.paused]).toEqual(["No audio yet", false]);
  fireEvent.click(era(postPunk!.label));
  expect(status()).toBe("Playing");
  fireEvent.click(screen.getByText("First runway track"));
  expect(spotify.uri).toBe(spotifyUri(homeQueue()[0]!.link));
  expect([status(), screen.getByTestId("runway").textContent]).toEqual(["Ready to play", "0:true"]);
});

it("adds nothing to the runway queue", () => {
  const links = homeQueue().map(t => t.link);
  expect(links).toContain(featureTrack.link);
  for (const t of ERAS.flatMap(e => e.tracks)) expect(links).not.toContain(t.link);
});

it("offers Spotify itself when playback doesn't start", () => {
  open();
  fireEvent.click(screen.getByRole("button", { name: /^Play selected era/ }));
  act(() => { Object.assign(spotify, { paused: true, positionMs: 0, stalled: true }); spotify.redraw(); });
  expect(status()).toBe("Ready to play");
  expect(screen.getByRole("link", { name: "Open “Transmission” in Spotify" }).getAttribute("href")).toBe(postPunk!.tracks[0]!.link);
});

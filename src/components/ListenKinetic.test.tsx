import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useRef, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ListenKinetic } from "./ListenKinetic";
import { ListenPlayer, type PlayerControls } from "./ListenPlayer";
import type { SoundPhase } from "@/lib/playlist-flow";
import type { MixSong } from "@/lib/listening-room";

vi.mock("@/lib/album-art", async original => ({ ...(await original<object>()), useAlbumArt: () => null }));

// Spotify's side of the iFrame API: it plays nothing, and reports only what a test makes it report.
type Update = { data: { isPaused: boolean; isBuffering: boolean; duration: number; position: number } };
const spotify = { made: 0, uri: "", play: vi.fn(), togglePlay: vi.fn(), loadUri: vi.fn(), seek: vi.fn(), destroy: vi.fn(), ready: () => {}, update: (_: Update) => {} };
const report = (isPaused: boolean, position = 1000, duration = 30000) => act(() => spotify.update({ data: { isPaused, isBuffering: false, duration, position } }));
const api = {
  createController: (_el: HTMLElement, { uri }: { uri: string }, made: (c: object) => void) => {
    spotify.made++; spotify.uri = uri;
    made({ ...spotify, addListener: (event: string, listener: never) => { if (event === "ready") spotify.ready = listener; else spotify.update = listener; } });
  },
};
/** Spotify's script arriving, the way the page asks for it. */
const arrive = async () => {
  await act(async () => { (window as unknown as { onSpotifyIframeApiReady?: (a: object) => void }).onSpotifyIframeApiReady?.(api); await Promise.resolve(); });
  await waitFor(() => expect(spotify.made).toBeGreaterThan(0));
  act(() => spotify.ready());
};

const song = (title: string, n: string): MixSong => ({ caption: `${title} — Artist`, title, artist: "Artist", art: "", alt: "", link: `https://open.spotify.com/track/${n.repeat(22)}` });
const LISTS = [{ id: "mix", title: "The Autumn Mix", songs: [song("Bags", "a")] }, { id: "runway", title: "Runway Songs", songs: [song("Lucky", "b")] }];

/** The room in miniature: the real list and the real bar, sharing one player. */
function Room({ lists = LISTS }: { lists?: typeof LISTS }) {
  const [chosen, setChosen] = useState<string | null>(null), [current, setCurrent] = useState<string | null>(null);
  const [heard, setHeard] = useState<{ phase: SoundPhase; link: string }>({ phase: "idle", link: "" });
  const controls = useRef<PlayerControls>(null);
  const now = (lists.find(l => l.id === current) ?? lists[0])?.songs[0] ?? LISTS[0]!.songs[0]!;
  return <>
    <ListenKinetic playlists={lists.map(l => ({ id: l.id, title: l.title, songs: l.songs.length }))} chosen={chosen} onChoose={setChosen} current={current} song={now.title}
      phase={!current ? "idle" : heard.link === now.link ? heard.phase : "starting"} link={now.link}
      onAct={(kind, id) => (kind === "listen" ? setCurrent(id) : kind === "pause" ? controls.current?.pause() : controls.current?.start())} />
    <ListenPlayer song={now} listening={current !== null} onListen={() => {}} onPrev={() => {}} onNext={() => {}} wearingOpen={false} onWearingChange={() => {}} controls={controls} onPhase={(phase, link) => setHeard({ phase, link })} />
  </>;
}
const strip = () => document.querySelector<HTMLElement>(".kp-strip")!;
const choose = (name: string) => fireEvent.click(screen.getByRole("radio", { name }));
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

describe("Choose your soundtrack", () => {
  beforeEach(() => { localStorage.clear(); Object.assign(spotify, { made: 0, uri: "" }); [spotify.play, spotify.togglePlay, spotify.loadUri, spotify.destroy].forEach(f => f.mockClear()); });
  afterEach(cleanup);

  it("starts with nothing chosen and nothing to press", () => {
    render(<Room />);
    expect(screen.getAllByRole("radio").some(r => (r as HTMLInputElement).checked)).toBe(false);
    expect(strip()).toHaveTextContent("Select a playlist to begin.");
    expect(strip().querySelector("button")).toBeNull();
  });

  it("chooses without a sound: no script, no player, no request", () => {
    render(<Room />);
    choose("The Autumn Mix"); choose("Runway Songs");
    expect(screen.getByRole("radio", { name: "Runway Songs" })).toBeChecked();
    expect(strip()).toHaveTextContent("Ready to play");
    expect(screen.getByRole("button", { name: "Listen to playlist" })).toBeEnabled();
    expect(document.querySelector('script[src*="spotify"]')).toBeNull();
    expect(spotify.made).toBe(0);
  });

  it("plays when asked, says so only once Spotify confirms it, then pauses and resumes the same song", async () => {
    render(<Room />);
    choose("The Autumn Mix"); press("Listen to playlist");
    expect(strip()).toHaveTextContent("Starting playback…");
    const starting = screen.getByRole("button", { name: "Starting…" });
    fireEvent.click(starting); fireEvent.click(starting);
    await arrive();
    expect(spotify.made).toBe(1);
    expect(spotify.play).toHaveBeenCalledTimes(1);
    expect(strip()).not.toHaveTextContent("Playing");
    report(false);
    expect(screen.getByRole("status")).toHaveTextContent("Playing: The Autumn Mix.");
    press("Pause");
    expect(spotify.togglePlay).toHaveBeenCalledTimes(1);
    report(true, 4000);
    expect(strip()).toHaveTextContent("Paused");
    press("Resume");
    expect(spotify.togglePlay).toHaveBeenCalledTimes(2);
    expect(spotify.seek).not.toHaveBeenCalled();
  });

  it("keeps the first playlist going while another is chosen, and switches only when asked", async () => {
    render(<Room />);
    choose("The Autumn Mix"); press("Listen to playlist"); await arrive(); report(false);
    choose("Runway Songs");
    expect(spotify.loadUri).not.toHaveBeenCalled();
    expect(spotify.togglePlay).not.toHaveBeenCalled();
    expect(strip()).toHaveTextContent("Now playing: The Autumn Mix");
    expect(screen.getByRole("radio", { name: "The Autumn Mix" })).toHaveAccessibleDescription("Playing");
    expect(screen.getByRole("radio", { name: "Runway Songs" })).toHaveAccessibleDescription("Selected");
    press("Listen to this playlist");
    expect(spotify.loadUri).toHaveBeenCalledWith(`spotify:track:${"b".repeat(22)}`);
    expect(strip()).toHaveTextContent("Starting playback…");
    report(false, 200, 31000);
    expect(screen.getByRole("radio", { name: "Runway Songs" })).toHaveAccessibleDescription("Playing");
    expect(screen.getByRole("radio", { name: "The Autumn Mix" })).toHaveAccessibleDescription("1 song");
    expect(spotify.made).toBe(1);
  });

  it("says when Spotify doesn't start, and recovers with Retry", async () => {
    render(<Room />);
    choose("The Autumn Mix"); press("Listen to playlist"); await arrive();
    vi.useFakeTimers();
    try {
      act(() => spotify.ready());
      act(() => { vi.advanceTimersByTime(4100); });
    } finally { vi.useRealTimers(); }
    expect(strip()).toHaveTextContent("Spotify didn’t start.");
    expect(screen.getByRole("link", { name: "Open in Spotify" })).toHaveAttribute("href", LISTS[0]!.songs[0]!.link);
    choose("Runway Songs");
    expect(screen.getByRole("button", { name: "Listen to playlist" })).toBeEnabled();
    choose("The Autumn Mix");
    const before = spotify.play.mock.calls.length;
    press("Retry");
    expect(spotify.play.mock.calls.length).toBe(before + 1);
    expect(strip()).toHaveTextContent("Starting playback…");
    report(false);
    expect(screen.getByRole("button", { name: "Pause" })).toBeEnabled();
  });

  it("says so when there are no playlists, with nothing to press", () => {
    render(<Room lists={[]} />);
    expect(screen.getByText("No playlists available yet.")).toBeVisible();
    expect(screen.queryByRole("radio")).toBeNull();
    expect(document.querySelector(".kp button")).toBeNull();
  });
});

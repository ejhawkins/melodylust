import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RunwayFinder } from "./RunwayFinder";
import type { SoundPhase } from "@/lib/playlist-flow";
import type { ShowSong } from "@/lib/show-search";

const SONGS: ShowSong[] = [
  { link: "a", title: "Sin Thetik", artist: "Plastikman", house: "Prada", season: "Spring/Summer", year: 2021, designers: ["Raf Simons"] },
  { link: "c", title: "Narkosis", artist: "Plastikman", house: "Prada", season: "Fall/Winter", year: 2021, designers: ["Raf Simons"] },
  { link: "b", title: "Runway", artist: "La Femme", house: "Celine", season: "Spring/Summer", year: 2019, designers: ["Hedi Slimane"] },
];
const acts = { onPlay: vi.fn(), onPause: vi.fn(), onResume: vi.fn() };
const finder = (playing: string | null = null, phase: SoundPhase = "idle") => <RunwayFinder songs={SONGS} playing={playing} phase={phase} {...acts} />;
const set = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const title = () => screen.getByRole("heading", { level: 3 }).textContent;
const NAME = "Designer / Fashion house";
beforeEach(() => { Element.prototype.scrollIntoView = vi.fn(); });
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("RunwayFinder", () => {
  it("searches, opens a show and only then plays, all without a sound of its own", () => {
    render(finder());
    set(NAME, "prada");
    expect(title()).toBe("Find a designer.");
    press("Find shows");
    expect(title()).toBe("The archive.");
    expect(document.activeElement).toBe(screen.getByRole("heading", { level: 3 }));
    expect(screen.getByRole("status").textContent).toBe("2 shows found.");
    expect(screen.getByText("prada · Any season · Any year")).toBeTruthy();
    press("View show: Prada Spring/Summer 2021");
    expect(title()).toBe("Prada.");
    expect(acts.onPlay).not.toHaveBeenCalled();
    press("Play Sin Thetik by Plastikman");
    expect(acts.onPlay).toHaveBeenCalledWith("a");
    press("Back to results");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "View show: Prada Spring/Summer 2021" }));
  });
  it("goes back to edit the search with its answers still in place", () => {
    render(finder());
    set(NAME, "celine"); set("Year", "2019");
    press("Find shows"); press("Edit search");
    expect(document.activeElement).toBe(screen.getByLabelText(NAME));
    expect((screen.getByLabelText("Year") as HTMLSelectElement).value).toBe("2019");
  });
  it("offers to drop the season and year when only they rule a name out", () => {
    render(finder());
    set(NAME, "celine"); set("Season", "Autumn/Winter");
    press("Find shows");
    expect(title()).toBe("No matching shows.");
    press("Edit designer name");
    expect(document.activeElement).toBe(screen.getByLabelText(NAME));
    press("Clear season & year");
    expect(title()).toBe("The archive.");
    expect(screen.getByRole("status").textContent).toBe("1 show found.");
  });
  it("searches again from no match once something is changed", () => {
    render(finder());
    set(NAME, "celine"); set("Season", "Autumn/Winter");
    press("Find shows");
    set("Season", "Spring/Summer");
    press("Find shows");
    expect(title()).toBe("The archive.");
  });
  it("sends a name that isn't on file to the full list of designers", () => {
    render(finder());
    set(NAME, "gucci");
    press("Find shows");
    expect(screen.getByText("We have no songs on file for that name yet.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Clear season & year" })).toBeNull();
    press("Browse all designers");
    expect(title()).toBe("All designers.");
    press(/^Celine/);
    expect(screen.getByText("Celine · Any season · Any year")).toBeTruthy();
  });
  it("pauses and resumes the song in the player", () => {
    const { rerender } = render(finder("a", "playing"));
    set(NAME, "prada ss21"); press("Find shows"); press(/^View show/);
    press("Pause Sin Thetik by Plastikman");
    expect(acts.onPause).toHaveBeenCalledOnce();
    rerender(finder("a", "paused"));
    press("Resume Sin Thetik by Plastikman");
    expect(acts.onResume).toHaveBeenCalledOnce();
    expect(acts.onPlay).not.toHaveBeenCalled();
  });
});

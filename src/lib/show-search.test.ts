import { describe, expect, it } from "vitest";
import { homeQueue, leadTrack } from "./editorial-home";
import { resolveSampler } from "./runway-sampler";
import { runwaySongs } from "./runway-songs";
import { ANY_SHOW, askLine, findShows, seasonLine, showHouses, showNames, showSeasons, showSongs, showYears, type ShowAsk } from "./show-search";

const songs = showSongs(runwaySongs(resolveSampler({ edits: {}, added: [] })), homeQueue());
const found = (name: string, rest: Partial<ShowAsk> = {}) => findShows(songs, { ...ANY_SHOW, name, ...rest }).map(s => `${s.house} ${seasonLine(s)}`);

describe("find a designer", () => {
  it("holds every track once, the lead story's record included", () => {
    expect(new Set(songs.map(s => s.link)).size).toBe(songs.length);
    expect(songs.find(s => s.link === leadTrack.link)).toMatchObject({ house: "Prada", season: "Spring/Summer", year: 2027 });
  });
  it("finds a house, newest show first, with a show's songs together", () => {
    const prada = findShows(songs, { ...ANY_SHOW, name: "prada" });
    expect(prada[0]).toMatchObject({ house: "Prada", year: 2027 });
    expect(prada.map(s => s.year)).toEqual([...prada.map(s => s.year)].sort((a, b) => b - a));
    expect(prada.find(s => s.season === "Resort")?.songs).toHaveLength(3);
    expect(found("prada", { year: "2021" })).toEqual(["Prada Autumn/Winter 2021", "Prada Spring/Summer 2021"]);
  });
  it("finds a house by its designer, and takes any case or part of a name", () => {
    expect(found("Slimane")).toEqual(found("celine"));
    expect(found("dem")).toEqual(found("BALENCIAGA"));
    expect(found("rada")).toEqual([]);
  });
  it("narrows by season and year, whatever the house calls the season", () => {
    expect(found("", { season: "Spring/Summer", year: "2025" })).toEqual(["Balenciaga Summer 2025"]);
    expect(found("prada", { season: "Spring/Summer", year: "2027" })).toEqual(["Prada Spring/Summer 2027"]);
    expect(found("prada", { season: "Autumn/Winter", year: "2027" })).toEqual([]);
    expect(found("prada ss21")).toEqual(["Prada Spring/Summer 2021"]);
    expect(found("prada aw21")).toEqual(found("prada fw21"));
  });
  it("finds everything when nothing is asked for", () => {
    expect(found("").length).toBe(showHouses(songs).reduce((n, h) => n + h.shows, 0));
    expect(askLine(ANY_SHOW)).toBe("Any designer · Any season · Any year");
    expect(askLine({ name: " Prada ", season: "", year: "2027" })).toBe("Prada · Any season · 2027");
  });
  it("offers only names, seasons and years that lead somewhere", () => {
    expect(showSeasons(songs).slice(0, 2)).toEqual(["Spring/Summer", "Autumn/Winter"]);
    expect(showYears(songs)[0]).toBe("2027");
    for (const season of showSeasons(songs)) expect(found("", { season }), season).not.toEqual([]);
    for (const year of showYears(songs)) expect(found("", { year }), year).not.toEqual([]);
    for (const name of showNames(songs)) expect(found(name), name).not.toEqual([]);
    for (const h of showHouses(songs)) expect(found(h.house), h.house).toHaveLength(h.shows);
  });
});

import { describe, expect, it } from "vitest";
import { spotifyUri } from "./editorial-home";
import { ALL_SONGS, decadesOf, heardAt, houseById, houseQueue, HOUSES, songLink, viewSongs, withDecade, yearsOf } from "./houses";

const levis = houseById("levis")!;
const ids = (view: Partial<typeof ALL_SONGS>) => viewSongs(levis.songs, { ...ALL_SONGS, ...view }).map(s => s.id);

describe("house pages", () => {
  it("keeps every reference in a house pointing at something", () => {
    for (const house of HOUSES) {
      const songs = new Set(house.songs.map(s => s.id));
      expect(songs.size).toBe(house.songs.length);
      const entries = house.entries.flatMap(e => e.list);
      for (const id of [...house.picks.ids, ...entries.flatMap(e => e.song ?? [])]) expect(songs).toContain(id);
      for (const link of [...entries.flatMap(e => e.links), ...house.story.reads, ...house.story.sources]) expect(link.url).toMatch(/^https:\/\//);
    }
  });

  it("gives the player only songs it can play, each with its cover", () => {
    const queue = houseQueue(levis);
    expect(queue).toHaveLength(levis.songs.length - 1);
    expect(queue.every(t => spotifyUri(t.link) && t.art)).toBe(true);
    expect(queue[0]).toMatchObject({ title: "I Heard It Through the Grapevine", house: "Levi’s", show: "1985" });
    expect(songLink(levis.songs.find(s => s.id === "inside")!)).toBe("");
  });

  it("gives the year once", () => {
    expect(heardAt(levis.songs.find(s => s.id === "break-free")!)).toBe("sacai, Men’s Fall 2026");
    expect(heardAt(levis.songs[0]!)).toBe("Launderette, 1985");
  });

  it("marks the seven UK number ones", () => {
    expect(levis.songs.filter(s => s.note === "UK no. 1").map(s => s.id)).toEqual(["stand-by-me", "the-joker", "should-i-stay", "inside", "boombastic", "spaceman", "flat-beat"]);
  });

  it("filters by decade and year, and sorts", () => {
    expect(decadesOf(levis.songs)).toEqual([2020, 2000, 1990, 1980]);
    expect(yearsOf(levis.songs, 2000)).toEqual([2003, 2001, 2000]);
    expect(ids({ decade: 2000 })).toEqual(["crazy-beat", "before-you-leave", "dirge"]);
    expect(ids({ year: 1992 })).toEqual(["mad-about-the-boy", "piece-of-my-heart"]);
    expect(ids({ sort: "oldest" })[0]).toBe("grapevine");
    expect(ids({ sort: "title" })[0]).toBe("20th-century-boy");
    expect(ids({ sort: "artist", decade: 1990 }).slice(-2)).toEqual(["inside", "20th-century-boy"]);
  });

  it("lets go of a year outside a newly chosen decade", () => {
    expect(withDecade({ ...ALL_SONGS, year: 1992 }, 1980).year).toBeNull();
    expect(withDecade({ ...ALL_SONGS, year: 1992 }, 1990).year).toBe(1992);
  });
});

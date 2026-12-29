import { describe, expect, it } from "vitest";
import { homeQueue, leadStory } from "./editorial-home";
import { listedSong, sleeveLines, elsewhere, halves, heardAt, inkFrom, knownSong, moreRunway, PLAIN_INK, posterName, runwaySong, wornWith } from "./song-page";

const LEAD = "75SqjGbzUnlQzytV5UzKER", BIRD = "7cUViSSu09qI9n6HGrmDby", IVY = "2ZWlPOoWh0626oTaHrnl2a";
const flat = (...c: [number, number, number][]) => c.flatMap(([r, g, b]) => [r, g, b, 255]);

describe("the shared song page", () => {
  it("knows every queued runway song without asking Spotify", () => {
    for (const t of homeQueue()) expect(knownSong(t.link.split("/track/")[1]!)).toMatchObject({ title: t.title, artist: t.artist, url: t.link });
    expect(knownSong(IVY)).toBeNull();
  });
  it("tells the whole lead story, and says nothing it can't for the rest", () => {
    const { lead, more } = heardAt(runwaySong(LEAD)!);
    expect(lead).toBe("The show opened with Malcolm McLaren’s 1984 take on Madama Butterfly — Puccini’s opera run through an ’80s synthetic beat.");
    expect([lead, ...more].join(" ").replace(/\s+/g, " ")).toBe(leadStory.body.replace(/\s+/g, " "));
    for (const t of homeQueue()) {
      const said = heardAt(runwaySong(t.link.split("/track/")[1]!)!);
      expect(`${said.lead} ${said.version ?? ""}`).not.toMatch(/\bTK\b|undefined/);
    }
  });
  it("dresses only the lead story's record", () => {
    expect(wornWith(LEAD).map(w => w.word)).toEqual(["Skirt", "Top", "Shoe", "Odd", "Finish"]);
    expect(wornWith(BIRD)).toEqual([]);
  });
  it("offers two more shows, never the one on the page", () => {
    for (const id of [LEAD, BIRD, IVY]) {
      const more = moreRunway(id);
      expect(new Set([runwaySong(id)?.house, ...more.map(m => m.house)]).size).toBe(3);
    }
  });
  it("links Spotify to the song and searches the rest", () => {
    const [spotify, ...rest] = elsewhere({ title: "A & B", artist: "C", url: "https://open.spotify.com/track/x" });
    expect(spotify!.url).toBe("https://open.spotify.com/track/x");
    for (const r of rest) { expect(r.url).toContain("A%20%26%20B%20C"); expect(r.does).toBe("Searches for it"); }
  });
  it("sets the house behind the cover, or the artist", () => {
    expect(posterName("Malcolm McLaren", "Prada")).toBe("Prada");
    expect(posterName("Tyler, The Creator")).toBe("Tyler, The Creator");
    expect(posterName("Britney Spears, BFRND, Somebody Else")).toBe("Britney Spears");
    expect(halves("Prada")).toEqual({ first: "Pra", rest: "da", apart: false });
    expect(halves("Thom Browne")).toEqual({ first: "Thom", rest: "Browne", apart: true });
  });
  it("takes a deep ground and a pale tint from the cover", () => {
    const { ground, tint } = inkFrom(flat([150, 30, 40], [140, 25, 35], [160, 20, 30], [240, 210, 130]));
    expect(ground).toMatch(/^hsl\(35\d 55% 16%\)$/);
    expect(tint).toMatch(/^hsl\(4\d \d+% 78%\)$/);
    expect(inkFrom(flat([10, 10, 10], [240, 240, 240], [128, 128, 128]))).toEqual(PLAIN_INK);
  });
});

it("reads a song off a shared list, with or without a Spotify track", () => {
  expect(listedSong({ name: "Ivy — Frank Ocean", detail: "", link: "https://open.spotify.com/track/2ZWlPOoWh0626oTaHrnl2a" })).toEqual({ id: "2ZWlPOoWh0626oTaHrnl2a", title: "Ivy", artist: "Frank Ocean", art: null, url: "https://open.spotify.com/track/2ZWlPOoWh0626oTaHrnl2a" });
  expect(listedSong({ name: "Low Tide", detail: "Ana Vale", link: "" })).toMatchObject({ id: "", title: "Low Tide", artist: "Ana Vale", url: "https://open.spotify.com/search/Low%20Tide%20Ana%20Vale" });
  expect(listedSong({ name: "Ana Vale", detail: "Artist rotation", link: "" })).toMatchObject({ title: "Ana Vale", artist: "" });
  expect(listedSong({ name: "Anything", detail: "", link: "https://open.spotify.com/track/7cUViSSu09qI9n6HGrmDby" }).title).toBe("Bird Song");
});

it("sets a title in three lines at most", () => {
  expect(sleeveLines("Cranes in the Sky")).toEqual(["Cranes", "in the", "Sky"]);
  expect(sleeveLines("Tyla")).toEqual(["Tyla"]);
});

it("knows a typed song that is already on the site", () => {
  expect(listedSong({ name: "Dance", detail: "slayyyter", link: "https://open.spotify.com/search/Slayyyter%20Dance" })).toMatchObject({ id: "5rfOARz6QO73wPATyMtQQZ", title: "DANCE...", artist: "Slayyyter" });
  expect(listedSong({ name: "Day 'N' Nite", detail: "Kid Cudi", link: "" }).id).toBe(""); // the site only has the remix
});

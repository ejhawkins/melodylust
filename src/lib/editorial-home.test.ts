import { describe, expect, it } from "vitest";
import { clock, coverArt, deckOf, featureTrack, homeQueue, leadStory, leadTrack, nn, runwayFormula, spotifyUri } from "./editorial-home";

describe("editorial home edit", () => {
  it("leads with the runway story", () => {
    expect(leadStory.category).toBe("Runway");
  });

  it("cuts a deck to two sentences, keeping closing quotes", () => {
    expect(deckOf("One. Two “three.” Four.")).toBe("One. Two “three.”");
    expect(deckOf("No full stop")).toBe("No full stop");
  });

  it("spins Britney Spears's Work Bitch, a Prada runway track, on the Shop the Sound record", () => {
    expect(featureTrack).toMatchObject({ title: "Work Bitch", artist: "Britney Spears", house: "Prada", link: "https://open.spotify.com/track/3KliPMvk1EvFZu9cvkj8p1" });
    expect(featureTrack.art).toMatch(/^https:\/\/i\.scdn\.co\/image\//);
  });

  it("queues playable tracks with the Shop the Sound record once, last", () => {
    const queue = homeQueue();
    expect(queue.length).toBeGreaterThan(3);
    expect(queue.at(-1)).toEqual(featureTrack);
    expect(queue.filter(t => t.link === featureTrack.link)).toHaveLength(1);
    for (const t of queue) expect(spotifyUri(t.link)).toMatch(/^spotify:track:[A-Za-z0-9]{22}$/);
  });

  it("reads Spotify track links only", () => {
    expect(spotifyUri("https://open.spotify.com/track/0Vtvich3vkhne7Pzum3tXF")).toBe("spotify:track:0Vtvich3vkhne7Pzum3tXF");
    expect(spotifyUri("https://example.com/track/0Vtvich3vkhne7Pzum3tXF")).toBeNull();
  });

  it("formats clocks and running numbers", () => {
    expect(clock(0)).toBe("0:00");
    expect(clock(NaN)).toBe("0:00");
    expect(clock(61_500)).toBe("1:01");
    expect(nn(4)).toBe("04");
  });
});

describe("runwayFormula", () => {
  it("walks Prada SS27 as five parts, from the constant skirt to the finish, each with a note", () => {
    expect(runwayFormula.items.map(i => i.label)).toEqual(["The skirt", "The top", "The shoe", "The odd detail", "The finish"]);
    for (const item of runwayFormula.items) expect(item.note.length).toBeGreaterThan(40);
  });
  it("gives every carousel card a photograph, alt text, a credit and a caption", () => {
    for (const item of runwayFormula.items) {
      expect(item.image).toMatch(/^https:\/\/images\.unsplash\.com\/photo-/);
      expect(item.alt.length).toBeGreaterThan(10);
      expect(item.credit).toBe("Unsplash");
      expect(item.caption.length).toBeGreaterThan(20);
      expect(item.designer).toBe("Prada SS27");
    }
    expect(new Set(runwayFormula.items.map(i => i.image)).size).toBe(runwayFormula.items.length);
  });
  it("cites only https sources, Prada's own show notes first", () => {
    expect(runwayFormula.sources[0]?.url).toMatch(/^https:\/\/www\.prada\.com\//);
    for (const src of runwayFormula.sources) expect(src.url).toMatch(/^https:\/\//);
  });
});

describe("cover art", () => {
  it("gives the lead track and every queued track a 640px Spotify cover", () => {
    expect(leadTrack.art).toBe("https://i.scdn.co/image/ab67616d0000b27338f002a4c99afd796b565c61");
    for (const t of homeQueue()) expect(t.art, t.title).toMatch(/^https:\/\/i\.scdn\.co\/image\/ab67616d0000b273[0-9a-f]{24}$/);
  });
  it("returns nothing for a link without art on file", () => {
    expect(coverArt("https://open.spotify.com/track/0000000000000000000000")).toBeUndefined();
    expect(coverArt("https://example.com")).toBeUndefined();
  });
});

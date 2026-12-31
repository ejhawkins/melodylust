import { describe, expect, it } from "vitest";
import { clock, coverArt, deckOf, featureTrack, flipDelay, homeQueue, housesOf, leadStory, leadTrack, nn, ringItem, ringStep, roomQueue, runwayFormula, smallCover, soundStyles, splitWord, spotifyUri, swipeRest } from "./editorial-home";
import { runwayFromSearch, runwayRoomLink } from "./runway-shelf";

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

  it("carries every home page record to the Listening Room, the lead story's included", () => {
    const room = roomQueue();
    expect(room[0]).toMatchObject({ title: leadTrack.title, artist: leadTrack.artist, art: leadTrack.art });
    homeQueue().forEach((t, i) => expect(runwayFromSearch(runwayRoomLink(t).replace("/listening-room", ""), room), t.title).toBe(i));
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
  it("gives every carousel card a caption and its own moving poster, worded from the piece itself", () => {
    for (const { label, caption, note, designer, poster } of runwayFormula.items) {
      expect(caption.length).toBeGreaterThan(20);
      expect(designer).toBe("Prada SS27");
      expect(label.toLowerCase()).toContain(poster.word.toLowerCase());
      const said = `${label} ${caption} ${note} ${designer} back for`.toLowerCase();
      for (const line of poster.lines) expect(said, line).toContain(line.toLowerCase());
    }
    expect(new Set(runwayFormula.items.map(i => i.poster.move)).size).toBe(runwayFormula.items.length);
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

describe("record stack", () => {
  it("steps the short way round the ring, from any running position", () => {
    expect(ringStep(0, 0, 14)).toBe(0);
    expect(ringStep(0, 13, 14)).toBe(-1);
    expect(ringStep(-1, 0, 14)).toBe(1);
    expect(ringStep(27, 2, 14)).toBe(3);
  });

  it("counts every queued record under one house, pointing at its first", () => {
    const queue = homeQueue();
    const houses = housesOf(queue);
    expect(houses.reduce((sum, h) => sum + h.count, 0)).toBe(queue.length);
    houses.forEach(h => expect(queue.findIndex(t => t.house === h.house)).toBe(h.first));
  });

  it("finds the queue item at any running position", () => {
    expect([ringItem(-1, 14), ringItem(0, 14), ringItem(30, 14)]).toEqual([13, 0, 2]);
  });

  it("holds still over the pulled-out record and flips quicker toward the edges", () => {
    expect(flipDelay(0.1)).toBeNull();
    expect(flipDelay(-0.3)).toBe(flipDelay(0.3));
    expect(flipDelay(1)!).toBeLessThan(flipDelay(0.3)!);
  });

  it("settles a swipe on a whole record, further for a faster flick", () => {
    expect(swipeRest(3.4, 0, 0)).toBe(3);
    expect(swipeRest(0.2, 0, 0)).toBe(0);
    expect(swipeRest(0.1, 0.005, 0)).toBe(1);
    expect(swipeRest(-0.1, -0.005, 0)).toBe(-1);
    expect(swipeRest(2, 0.02, 0)).toBeGreaterThan(swipeRest(2, 0.01, 0));
    expect(swipeRest(0, 9, 0)).toBe(10);
  });

  it("asks for the 300px cover", () => {
    expect(smallCover("https://i.scdn.co/image/ab67616d0000b273abc")).toBe("https://i.scdn.co/image/ab67616d00001e02abc");
    expect(smallCover(undefined)).toBeUndefined();
  });
});

describe("sound and style connections", () => {
  it("claims only what the linked story says", () => {
    soundStyles.forEach(({ sound, style, story }) => {
      const text = `${story.title} ${story.intro} ${story.body}`.toLowerCase();
      const words = `${sound} ${style}`.toLowerCase().split(/[\s,]+/).filter(w => !["the", "and", "a"].includes(w));
      expect(words.filter(w => !text.includes(w)), sound).toEqual([]);
    });
  });

  it("halves a sound's name, or cuts a word 30/70", () => {
    expect(splitWord("Post-punk")).toEqual(["Post-", "punk"]);
    expect(splitWord("Grime")).toEqual(["Gri", "me"]);
    expect(splitWord("Balenciaga", 0.3)).toEqual(["Bal", "enciaga"]);
    expect(splitWord("Thom Browne", 0.3)).toEqual(["Thom", " Browne"]);
    soundStyles.forEach(({ sound }) => {
      expect(splitWord(sound).join("")).toBe(sound);
      expect(splitWord(sound).every(Boolean)).toBe(true);
    });
  });

  it("names each sound and story once", () => {
    expect(new Set(soundStyles.map(c => c.sound)).size).toBe(soundStyles.length);
    expect(new Set(soundStyles.map(c => c.story.id)).size).toBe(soundStyles.length);
  });
});

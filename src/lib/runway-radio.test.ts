import { expect, it } from "vitest";
import { spotifyUri } from "./editorial-home";
import { RADIO_STATIONS } from "./radio-stations";
import { BAND, ERAS, ERA_STATUS, eraLine, eraNote, eraOf, eraTune, eraTurn, openingEra, turnTo } from "./runway-radio";

it("takes every era, place and date from the Radio stations", () => {
  expect(ERAS.map(e => e.label)).toEqual(["Mod ’64", "Punk ’77", "Post-Punk ’79", "Grunge ’91"]);
  for (const era of ERAS) expect(RADIO_STATIONS.some(s => s.name === era.name && s.place === era.place)).toBe(true);
});

it("plays the station's own checked records, or one stand-in where it names none", () => {
  for (const era of ERAS) {
    const named = (RADIO_STATIONS.find(s => s.name === era.name)!.tracks ?? []).filter(t => t.spotifyId);
    expect(era.tracks.map(t => t.title)).toEqual(named.length ? named.map(t => t.title) : [era.tracks[0]!.title]);
    for (const t of era.tracks) expect(spotifyUri(t.link)).not.toBeNull();
  }
  const own = eraOf({ name: "Punk", place: "London ’77", uniform: [], tracks: [{ title: "Its own", artist: "Someone", year: 1977, spotifyId: "a".repeat(22) }] });
  expect(own.tracks.map(t => t.title)).toEqual(["Its own"]);
  expect(eraOf({ name: "Test", place: "Leeds ’80", uniform: [], tracks: [{ title: "Unchecked", artist: "Someone", year: 1980 }] }).tracks).toEqual([]);
});

it("opens on the era with the most to play", () => { expect(ERAS[openingEra()]!.name).toBe("Post-Punk"); expect(openingEra([])).toBe(0); });

it("counts from the first era, which has nothing before it", () => {
  expect(eraLine(0)).toBe("It starts with Mod.");
  expect(eraLine(1)).toBe("From Mod to Punk.");
});

it("rests the needle on a tick at the sides of the dial, and turns the short way", () => {
  const turns = ERAS.map((_, i) => eraTurn(i));
  expect(turns).toEqual([258, 282, 78, 102]);
  expect(turnTo(282, 78)).toBe(438);
  expect(turnTo(438, 282)).toBe(282);
  expect(turnTo(78, 78)).toBe(78);
});

it("tunes each era to its own year on the band", () => {
  expect(ERAS.map(e => Math.round(BAND.from + eraTune(e) * (BAND.to - BAND.from)))).toEqual([64, 77, 79, 91]);
  expect(eraTune({ label: "Undated" })).toBe(0);
});

it("says what will play, what is playing, and why nothing can", () => {
  const [, punk, postPunk] = ERAS;
  expect(eraNote(punk!, "ready")).toBe("One record: The Damned. Playback starts on request.");
  expect(eraNote(punk!, "none")).toBe("We haven’t verified any recordings for Punk ’77 yet, so there’s nothing to play here.");
  expect(eraNote(postPunk!, "ready")).toBe("Three records: Joy Division, Magazine and The Fall. Playback starts on request.");
  expect(eraNote(postPunk!, "playing", postPunk!.tracks[1])).toBe("“Shot by Both Sides” by Magazine, record 2 of 3.");
  expect(Object.values(ERA_STATUS).join(" ")).not.toMatch(/live/i);
});

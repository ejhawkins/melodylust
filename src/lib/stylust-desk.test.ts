import { describe, expect, it } from "vitest";
import { stories } from "@/data/home";
import { fillSquare, guessEms, hangRail, ideasFromAI, ideasFromLooks, pieceWord, RAIL, railFace, STARTER } from "./stylust-desk";

describe("the rail", () => {
  it("hangs every word the same length, flush with both margins, without touching", () => {
    for (const words of [["blazer", "shirt", "trousers", "earrings"], ["bag", "coat", "boot", "hat", "cap"]]) {
      const { length, words: hung } = hangRail(words.map((w, i) => guessEms(w, railFace(i))));
      hung.forEach((w, i) => expect(w.size * guessEms(words[i]!, railFace(i))).toBeCloseTo(length));
      expect(hung[0]!.x).toBeCloseTo(RAIL.pad);
      expect(hung.at(-1)!.x + hung.at(-1)!.wide).toBeCloseTo(RAIL.width - RAIL.pad);
      hung.slice(1).forEach((w, i) => expect(w.x - hung[i]!.x - hung[i]!.wide).toBeGreaterThan(27.9));
    }
  });
  it("centres a single piece, and spaces two evenly", () => {
    const [only] = hangRail([1.3]).words;
    expect(only!.x + only!.wide / 2).toBeCloseTo(RAIL.width / 2);
    const [a, b] = hangRail([1.3, 3]).words;
    expect(b!.x - a!.x - a!.wide).toBeCloseTo(a!.x);
    expect(RAIL.width - b!.x - b!.wide).toBeCloseTo(a!.x);
  });
});

it("fills each square to about the same height, whatever the word", () => {
  for (const word of ["coat", "dress", "blazer", "trousers", "earrings"]) {
    const { rows, cap, gap, stretch, size } = fillSquare(guessEms(word, "xxx"));
    const height = rows * cap * stretch + gap * (rows - 1);
    expect(height).toBeGreaterThan(65);
    expect(height).toBeLessThan(84);
    expect(size * guessEms(word, "xxx")).toBeLessThanOrEqual(88.01);
  }
});

it("splits a piece into the garment and what kind it is", () => {
  expect(pieceWord("The fluid blazer")).toMatchObject({ word: "blazer", kind: "fluid", move: "stripe" });
  expect(pieceWord("Sculptural earrings")).toMatchObject({ word: "earrings", move: "swing" });
  expect(pieceWord("Boots")).toMatchObject({ word: "Boots", kind: "" });
});

describe("ideas", () => {
  const ai = { title: "Night drive", why: "Slow and low.", pieces: [{ item: "polo shirt", note: "Buttoned", brand: "Ralph Lauren" }], source: null, inspiration: null };
  it("never presents a creative idea as something the artist wore", () => {
    const [idea] = ideasFromAI("Sade", [{ ...ai, basis: "creative" }]);
    expect(idea).toMatchObject({ label: "Creative idea", caveat: "An AI styling interpretation, not what Sade wore." });
    expect(idea!.pieces[0]!.name).toBe("Ralph Lauren polo shirt");
  });
  it("carries the quoted line of an evidence idea", () => {
    const [idea] = ideasFromAI("Sade", [{ ...ai, basis: "evidence", source: { articleId: "1", title: "T", url: "https://x.test", quote: "a black suit" } }]);
    expect(idea).toMatchObject({ label: "From the articles", quote: { text: "a black suit" } });
  });
  it("keeps the reasons of a rule-based outfit", () => {
    const [idea] = ideasFromLooks([{ id: "l", title: "Look", direction: "Go", pieces: [{ name: "Shirt", detail: "Try a fluid satin shirt" }], score: 1, reasons: [{ kind: "music", text: "R&B" }] }]);
    expect(idea).toMatchObject({ label: "Editorial suggestion", reasons: [{ text: "R&B" }] });
  });
});

it("opens on stories the journal really has", () => {
  for (const id of STARTER.stories) expect(stories.some(s => s.id === id)).toBe(true);
});

it("names a piece by its garment, however many words describe it", () => {
  expect(pieceWord("Braided, hand-beaded halo").word).toBe("halo");
});

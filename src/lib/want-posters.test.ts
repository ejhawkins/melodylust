import { describe, expect, it } from "vitest";
import { pieceMove, pieceTitle, shortName, posterLines, showOf, songTitle } from "./want-posters";
import type { WishItem } from "./wishlist";

const item = (over: Partial<WishItem>): WishItem => ({ id: "1", kind: "piece", name: "Silver coat", detail: "", link: "", note: "", ...over });

describe("poster titles", () => {
  it("names the product and drops what follows it", () => {
    expect(pieceTitle("Narrow knee-length skirt in soft yellow")).toBe("Narrow knee-length skirt");
    expect(pieceTitle("Leather jacket (vintage), size 8")).toBe("Leather jacket");
    expect(pieceTitle("The sculptural heel")).toBe("Ball heel boot");
  });
  it("shortens a long piece from the front, so the product word stays", () => {
    const title = pieceTitle("Saint Laurent oversized double-breasted wool blazer");
    expect(title.endsWith("wool blazer")).toBe(true);
    expect(title.length).toBeLessThanOrEqual(24);
  });
  it("never returns an empty title", () => {
    expect(pieceTitle("(untitled)")).toBe("(untitled)");
    expect(songTitle("(Intro)")).toBe("(Intro)");
    expect(pieceTitle("Supercalifragilisticexpialidocious")).toBe("Supercalifragilisticexpialidocious");
  });
  it("keeps a song's opening and leaves the version out", () => {
    expect(songTitle("Gimme More (BFRND Remix)")).toBe("Gimme More");
    expect(songTitle("Mad World - Feat. Gary Jules")).toBe("Mad World");
    expect(songTitle("It's the End of the World as We Know It")).toBe("It's the End of the…");
  });
});

describe("poster squares", () => {
  it("moves the way the product would", () => {
    expect([pieceMove("Ankle boot", 0), pieceMove("Suede bag", 0), pieceMove("Midi skirt", 0), pieceMove("Wool coat", 1)]).toEqual(["bounce", "swing", "hem", "stripe"]);
    expect(pieceMove("Something odd", 2)).toBe("swing");
  });
  it("puts the latest first, keeps the kinds apart and keeps each square's ground", () => {
    const items = [item({ id: "a", name: "Silver coat" }), item({ id: "s", kind: "song", name: "Work Bitch" }), item({ id: "b", name: "Red shoe" })];
    expect(posterLines(items, "piece").map(line => [line.id, line.tone])).toEqual([["b", 1], ["a", 0]]);
    expect(posterLines(items, "song").map(line => line.title)).toEqual(["Work Bitch"]);
  });
  it("describes a piece by the reader's note, then what is known about it", () => {
    const about = (over: Partial<WishItem>) => posterLines([item(over)], "piece")[0]!.about;
    expect(about({ note: "Size 8", detail: "Toteme" })).toBe("Size 8");
    expect(about({ detail: "Toteme" })).toBe("Toteme");
    expect(about({ name: "Vintage suede", detail: "Editorial inspiration" })).toMatch(/^Chocolate suede/);
    expect(about({})).toMatch(/Your note will show here/);
  });
  it("credits a runway look to its designer, season and year, without repeating its name", () => {
    const line = posterLines([item({ name: "Sweeping fabric curves", detail: "Sweeping fabric curves. From an AI summary of the show.", from: "Loewe Spring/Summer 2021" })], "piece")[0]!;
    expect(line.show).toEqual({ house: "Loewe", when: "Spring/Summer 2021" });
    expect(line.about).toBe("From an AI summary of the show.");
    expect(showOf("Wales Bonner Autumn/Winter 2016")).toEqual({ house: "Wales Bonner", when: "Autumn/Winter 2016" });
    expect(showOf("Balenciaga Summer 2025")).toEqual({ house: "Balenciaga", when: "Summer 2025" });
    for (const from of [undefined, "Stylust", "Added by you", "Donna Summer"]) expect(showOf(from)).toBeNull();
  });
});

it("cuts a store's product name down to the piece", () => {
  expect(shortName("Acne Studios - Oversized wool coat - Black", "Acne Studios")).toBe("Oversized wool coat");
  expect(shortName("TOTEME The Slouch waist bag in dark brown", "Toteme")).toBe("The Slouch waist bag");
  expect(shortName("Mini skirt | ZARA United States", "Zara")).toBe("Mini skirt");
  expect(shortName("Allbirds Men's Shoes", "allbirds")).toBe("Men's Shoes");
  expect(shortName("Boots")).toBe("Boots");
});

import { describe, expect, it } from "vitest";
import { FIT_ITEMS, quadrantPoles, voteShares, findLook, fitWish, fitWishName, inQuadrants, newVoterId, quadrantStep, savedFitWish } from "./fit-compass";

describe("fit compass", () => {
  it("each item has exactly four looks, one per quadrant", () => {
    for (const item of FIT_ITEMS) expect(item.looks.map(l => l.quadrant).sort()).toEqual(["bl", "br", "tl", "tr"]);
  });
  it("keeps every small crop inside its photo's width", () => {
    for (const { crop } of FIT_ITEMS.flatMap(i => i.looks)) { expect(crop.x).toBeGreaterThanOrEqual(0); expect(crop.x + crop.side).toBeLessThanOrEqual(1); expect(crop.y).toBeGreaterThanOrEqual(0); }
  });
  it("maps quadrants to the axis poles", () => {
    expect(quadrantPoles("tl")).toEqual({ x: "Polished", y: "After dark" });
    expect(quadrantPoles("br")).toEqual({ x: "Undone", y: "Daytime" });
  });
  it("every look has a valid Spotify track id", () => {
    for (const l of FIT_ITEMS.flatMap(i => i.looks)) expect(l.song.spotify).toMatch(/^[A-Za-z0-9]{22}$/);
  });
  it("vote shares sum to 100 and name a single leader", () => {
    const r = voteShares({ a: 1, b: 1, c: 1 }, ["a", "b", "c", "d"]);
    expect(Object.values(r.shares).reduce((n, v) => n + v, 0)).toBe(100);
    expect(r.leader).toBeNull();
    expect(voteShares({ a: 3, b: 1 }, ["a", "b"])).toMatchObject({ total: 4, shares: { a: 75, b: 25 }, leader: "a" });
    expect(voteShares({}, ["a"]).shares["a"]).toBe(0);
  });
  it("only accepts looks that exist", () => {
    expect(findLook("statement-coat", "mono")?.num).toBe("Look 02");
    expect(findLook("statement-coat", "nope")).toBeUndefined();
  });
  it("names the Want List row after item and look", () => {
    const item = FIT_ITEMS[0]!; expect(fitWishName(item, item.looks[0]!)).toBe("The Statement Coat — 70s suede");
  });
  it("moves an arrow key across the board and stops at its edges", () => {
    expect(inQuadrants(FIT_ITEMS[0]!).map(l => l.id)).toEqual(["mono", "colour", "suede", "offduty"]);
    expect([quadrantStep("tl", "ArrowRight"), quadrantStep("tl", "ArrowDown"), quadrantStep("br", "ArrowLeft"), quadrantStep("br", "ArrowUp")]).toEqual(["tr", "bl", "bl", "tr"]);
    expect([quadrantStep("tl", "ArrowLeft"), quadrantStep("br", "ArrowDown"), quadrantStep("tl", "Enter")]).toEqual([null, null, null]);
  });
  it("finds a look's own Want List row, and no other list's", () => {
    const item = FIT_ITEMS[0]!, look = item.looks[1]!, wish = { ...fitWish(item, look), id: "1" };
    expect(wish).toMatchObject({ kind: "piece", name: "The Statement Coat — Monochrome", from: "Style matrix" });
    expect(savedFitWish([{ ...wish, id: "2", from: "Fashion" }, wish], item, look)?.id).toBe("1");
    expect(savedFitWish([wish], item, item.looks[0]!)).toBeUndefined();
  });
  it("makes a voter id the vote server accepts, with or without crypto.randomUUID", () => {
    const accepted = /^[A-Za-z0-9-]{16,64}$/; // style-votes.functions.ts
    // Plain http (a phone on the Wi-Fi address) has no randomUUID; this used to throw and take the page down.
    const plainHttp = { getRandomValues: (bytes: Uint8Array) => bytes.fill(171) };
    expect(newVoterId(plainHttp)).toBe("ab".repeat(16));
    expect(newVoterId(plainHttp)).toMatch(accepted);
    expect(newVoterId({ ...plainHttp, randomUUID: () => "3f2b8c1e-5a47-4d09-9e6b-7c1d2a3b4c5d" })).toBe("3f2b8c1e-5a47-4d09-9e6b-7c1d2a3b4c5d");
    expect(newVoterId()).toMatch(accepted);
  });
});

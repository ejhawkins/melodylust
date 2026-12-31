import { describe, expect, it } from "vitest";
import { posterFit, posterWords } from "./product-poster";

describe("posterWords", () => {
  it("sets the garment big and keeps the rest of the name", () => {
    expect(posterWords("Shield Aviator")).toEqual({ word: "Aviator", rest: "Shield" });
    expect(posterWords("Silk camp-collar shirt")).toEqual({ word: "shirt", rest: "Silk camp-collar" });
    expect(posterWords("  Parka ")).toEqual({ word: "Parka", rest: "" });
  });
  it("looks past a trailing number, size or bracket", () => {
    expect(posterWords("Boots No. 5")).toEqual({ word: "Boots", rest: "No. 5" });
    expect(posterWords("Leather jacket (cropped)")).toEqual({ word: "jacket", rest: "Leather (cropped)" });
    expect(posterWords("501")).toEqual({ word: "501", rest: "" });
  });
});

describe("posterFit", () => {
  it("fills the width, then stretches up to its limit", () => {
    expect(posterFit(3, { width: 300, height: 84 })).toEqual({ size: 100, stretch: expect.closeTo(1.2) });
    expect(posterFit(3, { width: 300, height: 400 }).stretch).toBe(1.6);
  });
  it("lets the height stop a short word instead of running out of the top", () => {
    expect(posterFit(1, { width: 300, height: 70 })).toEqual({ size: expect.closeTo(100), stretch: 1 });
  });
  it("draws nothing until there is a box to fill", () => {
    expect(posterFit(3, { width: 0, height: 0 })).toEqual({ size: 0, stretch: 1 });
  });
});

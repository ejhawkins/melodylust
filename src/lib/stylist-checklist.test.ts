import { expect, it } from "vitest";
import { askFor, checklist, heardIn, onRail, type Pull } from "./stylist-checklist";
import type { Category, WardrobePiece } from "./wardrobe";

const piece = (name: string, category: Category, url = "https://www.elle.com/a", designer: string | null = null): WardrobePiece =>
  ({ name, category, designer, wornBy: null, detail: name, source: { title: "", publication: "Elle", url } });
const pull = (artist: string, pieces: WardrobePiece[], heard = {}): Pull => ({ artist, songs: [], step: "done", trouble: null, pieces, heard });

it("asks once for each artist and gathers their songs", () => {
  expect(askFor([{ artist: "Ana Vale", song: "Low Tide" }, { artist: " ", song: "Lost" }, { artist: "ana vale ", song: "Glass" }, { artist: "Cleo Hart", song: "" }]))
    .toEqual([{ artist: "Ana Vale", songs: ["Low Tide", "Glass"] }, { artist: "Cleo Hart", songs: [] }]);
});

it("finds the articles about a song, and never takes a common word for a title", () => {
  const articles = [
    { url: "1", title: "Ana Vale in the low tide video", summary: "" },
    { url: "2", title: "On tour", summary: "The Water singer wore a skirt." },
    { url: "3", title: "On tour", summary: "A dress the colour of water." },
  ];
  expect(heardIn(articles, ["Low Tide", "water"])).toEqual({ 1: "Low Tide", 2: "water" });
});

it("sorts by department, puts song coverage first and lets artists take turns", () => {
  const sheet = checklist([
    pull("Ana Vale", [piece("Boots", "Shoes"), piece("Red coat", "Outerwear"), piece("Heels", "Shoes", "song")], { song: "Low Tide" }),
    pull("Cleo Hart", [piece("Mules", "Shoes")]),
  ]);
  expect(sheet.map(d => [d.category, d.pieces.map(p => `${p.artist}: ${p.name}`)])).toEqual([
    ["Outerwear", ["Ana Vale: Red coat"]], ["Shoes", ["Ana Vale: Heels", "Cleo Hart: Mules", "Ana Vale: Boots"]],
  ]);
  expect(sheet[1]!.pieces[0]!.song).toBe("Low Tide");
});

it("tells two dresses apart by designer when they are saved", () => {
  const [dresses] = checklist([pull("Ana Vale", [piece("Dress", "Dresses", "a", "Maison Example"), piece("Dress", "Dresses", "b"), piece("Gown", "Dresses", "b", "Maison Example")])]);
  expect(dresses!.pieces.map(p => p.wish)).toEqual(["Maison Example dress", "Dress", "Gown"]);
});

it("hangs one piece a department until something is ticked", () => {
  const sheet = checklist([pull("Ana Vale", [piece("Boots", "Shoes"), piece("Heels", "Shoes"), piece("Red coat", "Outerwear")])]);
  expect(onRail(sheet, () => false).map(p => p.name)).toEqual(["Red coat", "Boots"]);
  expect(onRail(sheet, p => p.name === "Heels").map(p => p.name)).toEqual(["Heels"]);
});

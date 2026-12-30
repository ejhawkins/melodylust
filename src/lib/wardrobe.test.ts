import { expect, it } from "vitest";
import { departments, plainWardrobe, readWardrobe, wornBy } from "./wardrobe";

const articles = [
  { url: "https://x.test/1", title: "Ana Vale's tour wardrobe", publication: "Sample Paper", summary: "Ana Vale opened in a crystal-covered biker suit by Maison Example, with a wide-brim hat. Cleo Hart joined in a red dress." },
  { url: "https://x.test/2", title: "Best looks", publication: "Other Paper", summary: "Cleo Hart wore silver boots by Maison Example." },
];
const piece = (over: Record<string, unknown> = {}) => ({ article_id: "0", item: "crystal-covered biker suit", category: "Tailoring", designer: "Maison Example", worn_by: "Ana Vale", quote: "a crystal-covered biker suit by Maison Example", ...over });
const read = (...pieces: unknown[]) => readWardrobe({ pieces }, articles).flat();

it("shelves a piece with its house, wearer and article", () => {
  expect(read(piece())).toEqual([{ name: "Crystal-covered biker suit", category: "Tailoring", designer: "Maison Example", wornBy: "Ana Vale",
    detail: "A crystal-covered biker suit by Maison Example", source: { title: articles[0]!.title, publication: "Sample Paper", url: "https://x.test/1" } }]);
});

it("drops whatever the article doesn't say", () => {
  expect(read(piece({ quote: "a velvet cape by Maison Example", item: "velvet cape" }))).toEqual([]); // no such line
  expect(read(piece({ item: "pink biker suit" }))).toEqual([]); // the line never says pink
  expect(read(piece({ article_id: "9" }), piece({ category: "Cars" }), "nonsense")).toEqual([]);
  expect(read(piece({ designer: "Another House", worn_by: "Somebody Else" }))[0]).toMatchObject({ designer: null, wornBy: null });
  expect(read(piece(), piece())).toHaveLength(1);
  expect(readWardrobe(null, articles)).toEqual([[], []]);
});

it("keeps each person's clothes their own, and sorts them into departments", () => {
  const all = read(piece(), piece({ item: "red dress", category: "Dresses", designer: null, worn_by: "Cleo Hart", quote: "a red dress" }),
    piece({ article_id: "1", item: "silver boots", category: "Shoes", worn_by: "Cleo Hart", quote: "silver boots by Maison Example" }),
    piece({ item: "wide-brim hat", category: "Hats & eyewear", designer: null, worn_by: null, quote: "a wide-brim hat" }));
  expect(wornBy("ana vale", all).map(p => p.name)).toEqual(["Crystal-covered biker suit", "Wide-brim hat"]); // the hat: an article about them, nobody else named
  expect(wornBy(null, all)).toHaveLength(4);
  expect(departments(all).map(d => d.category)).toEqual(["Tailoring", "Dresses", "Shoes", "Hats & eyewear"]);
});

it("knows someone by one name or by both, in an article about them", () => {
  const all = read(piece(), piece({ article_id: "1", item: "silver boots", category: "Shoes", worn_by: "Cleo Hart", quote: "silver boots by Maison Example" }));
  expect(wornBy("Ana", all)).toHaveLength(1);
  expect(wornBy("Cleo", all)).toEqual([]); // that title never names them, so it could be another Cleo
  expect(wornBy("An", all)).toEqual([]);
});

it("fills the shelves from the garment words alone when there is no AI", () => {
  expect(plainWardrobe([{ ...articles[0]!, summary: "Ana Vale in a black suit. Ana Vale in silver boots." }], "Ana Vale").map(p => [p.name, p.category]))
    .toEqual([["Black suit", "Tailoring"], ["Silver boots", "Shoes"]]);
});

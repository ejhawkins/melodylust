import { expect, it } from "vitest";
import { articlePieces } from "./article-pieces";

const article = (title: string, summary: string) => ({ title, summary, publication: "Sample Paper", url: `https://x.test/${title.length}` });
const said = (summary: string, artist: string | null, title = "Best looks") => articlePieces([article(title, summary)], artist).map(p => [p.name, p.detail]);

it("describes a piece in the article's words, with its source", () => {
  expect(articlePieces([article("Ana Vale's tour", "The show: a black top hat and a small clock worn over one eye.")], "Ana Vale")).toEqual([
    { name: "hat", detail: "A black top hat and a small clock worn over one eye", source: { title: "Ana Vale's tour", publication: "Sample Paper", url: "https://x.test/15" } }]);
});

it("never hands one person's clothes to another", () => {
  const looks = "Looks back at the halftime wardrobes, from Cleo Hart's gold coat to Ana Vale performing barefoot.";
  expect(said(looks, "Ana Vale")).toEqual([]);
  expect(said(looks, "Cleo Hart")[0]![0]).toBe("gold coat");
  expect(said("A cream shirt with matching trousers; Cleo Hart appeared in a red dress.", "Ana Vale", "Ana Vale at the show").map(p => p[0])).toEqual(["shirt", "trousers"]);
  expect(said("Cleo Hart wore a red dress.", "Ana Vale")).toEqual([]);
  expect(said("Ana Vale wore custom Maison Example and Cleo Hart wore a red gown", "Ana Vale")).toEqual([]);
  expect(said("Ana Vale wore a black suit and Cleo Hart wore a red gown", "Ana Vale").map(p => p[0])).toEqual(["black suit"]);
});

it("keeps every described piece for a genre, lists each once, and puts named lines first", () => {
  expect(said("Cleo Hart wore a red dress.", null)).toEqual([["red dress", "Cleo Hart wore a red dress"]]);
  const two = [article("Ana Vale in full", "Finished with a white scarf, a black suit."), article("Best looks", "Ana Vale in a velvet cape. Ana Vale in a black suit.")];
  expect(articlePieces(two, "ana vale").map(p => p.name)).toEqual(["velvet cape", "black suit", "white scarf"]);
});

it("reads accents either way and survives a shortened title like Dr.", () => {
  expect(said("Zoé Marín's plaid jumpsuit paired with glittery Dr. Martens boots.", "Zoe Marin")[0]).toEqual(["plaid jumpsuit", "Zoé Marín's plaid jumpsuit paired with glittery Dr. Martens boots"]);
});

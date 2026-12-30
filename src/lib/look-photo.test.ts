import { describe, expect, it } from "vitest";
import trackerCsv from "../../data/articles-tracker.csv?raw";
import { EXAMPLE_LOOK, lookPhotoSchema, LOOK_PHOTO_PROMPT, rankLookArticles, readLookAnswer, soundFor } from "./look-photo";
import { parseEditorialCsv } from "./style-search";

describe("reading a photo's answer", () => {
  it("names a designer only from a mark it could read, and only ever as likely", () => {
    const pieces = readLookAnswer({ pieces: [
      { garment: "belt", description: "Wide.", tags: ["Black", "black", " Leather "], mark: { brand: "Gucci", seen: "GUCCI on the buckle" } },
      { garment: "coat", description: "Long.", tags: [], designer: "Prada", mark: null },
      { garment: "hat", mark: { brand: "Chanel" } },
    ] })!;
    expect(pieces.map(p => p.maker)).toEqual([{ status: "likely", name: "Gucci", why: "GUCCI on the buckle" }, { status: "unknown" }, { status: "unknown" }]);
    expect(pieces[0]).toMatchObject({ name: "Belt", tags: ["black", "leather"] });
  });
  it("tells no clothes from no answer, and skips a broken piece", () => {
    expect(readLookAnswer({ pieces: [] })).toEqual([]);
    expect(readLookAnswer(null)).toBeNull();
    expect(readLookAnswer({ pieces: [{ garment: "" }, { garment: "cape" }] })).toHaveLength(1);
  });
  it("asks about clothes, never the person", () => expect(LOOK_PHOTO_PROMPT).toMatch(/Never name, identify, guess or describe any person/));
  it("takes only a re-saved JPEG", () => {
    expect(lookPhotoSchema.safeParse({ photo: "data:image/jpeg;base64,AAAA" }).success).toBe(true);
    for (const photo of ["https://x.test/a.jpg", "data:image/svg+xml;base64,AAAA", "data:image/jpeg;base64,<b>"]) expect(lookPhotoSchema.safeParse({ photo }).success).toBe(false);
  });
});

describe("the sound of a look", () => {
  it("matches a radio era on what was worn, and says why", () => {
    const match = soundFor(EXAMPLE_LOOK)!;
    expect(match.era.name).toBe("Post-Punk");
    expect(match.because).toContain("coat");
    expect(soundFor([{ name: "Flannel shirt", tags: ["flannel", "90s"] }])!.era.name).toBe("Grunge");
  });
  it("offers nothing rather than a guess", () => expect(soundFor([{ name: "Tiara", tags: ["diamond"] }])).toBeNull());
});

it("finds real articles that name the garment, whole words only, and leaves the rest out", () => {
  const { documents } = parseEditorialCsv(trackerCsv);
  const found = rankLookArticles(documents, { garments: ["coat"], makers: [] });
  expect(found.length).toBeGreaterThan(0);
  for (const a of found) { const doc = documents.find(d => d.url === a.url)!; expect(`${doc.title} ${doc.summary}`).toMatch(/\bcoats?\b/i); }
  expect(rankLookArticles([{ title: "Coatings", publication: "P", published_at: "2026-01-01", url: "u", summary: "" }], { garments: ["coat"], makers: [] })).toEqual([]);
});

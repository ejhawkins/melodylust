import { expect, it } from "vitest";
import { coverQuery, pickCover, type AppleResult } from "./song-cover";

const hit = (artistName: string, trackName: string, more: AppleResult = {}): AppleResult => ({ artistName, trackName, collectionName: `${trackName} LP`, artworkUrl100: `https://img.test/${artistName}/100x100bb.jpg`, trackViewUrl: "https://music.apple.com/song", artistViewUrl: "https://music.apple.com/artist", ...more });

it("takes the song by the artist asked for, never a cover version", () => {
  const results = [hit("Smooth Tribute", "Low Tide"), hit("Ana Vale", "High Tide"), hit("Ana Vale", "Low Tide (Deluxe)")];
  expect(pickCover(results, { title: "Low Tide", artist: "Ana Vale" })).toEqual({ art: "https://img.test/Ana Vale/600x600bb.jpg", link: "https://music.apple.com/song", of: "Low Tide (Deluxe) LP" });
  expect(pickCover(results.slice(0, 2), { title: "Low Tide", artist: "Ana Vale" })).toBeNull();
});

it("reads shared credits, accents and other alphabets", () => {
  expect(pickCover([hit("Ana Vale, Bo & Cy", "Jump")], { title: "jump", artist: "Bo" })).not.toBeNull();
  expect(pickCover([hit("Beyoncé", "Déjà Vu")], { title: "Deja Vu", artist: "Beyonce" })).not.toBeNull();
  expect(pickCover([hit("宇多田ヒカル", "光")], { title: "桜", artist: "椎名林檎" })).toBeNull();
});

it("shows an artist typed in alone by one of their own covers, linked to the artist", () => {
  expect(coverQuery({ title: "Ana Vale", artist: "" }).get("attribute")).toBe("artistTerm");
  expect(pickCover([hit("Ana Valencia", "One"), hit("Ana Vale", "Two")], { title: "Ana Vale", artist: "" })).toMatchObject({ link: "https://music.apple.com/artist", of: "Two LP" });
});

it("needs both a picture and a link", () => {
  expect(pickCover([hit("Ana Vale", "Low Tide", { artworkUrl100: "http://img.test/a.jpg" }), hit("Ana Vale", "Low Tide", { trackViewUrl: "" })], { title: "Low Tide", artist: "Ana Vale" })).toBeNull();
});

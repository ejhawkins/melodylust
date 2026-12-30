import { beforeEach, expect, it } from "vitest";
import { CATALOG, createStudioPlaylist, readStudio, removeSaved, saveSong, setInPlaylist } from "./studio";
import { fileListedSongs, noteOnList, removeSong, songOf, takeOffList, wantItems } from "./want-songs";
import { addWish, type WishItem } from "./wishlist";

const wishes = () => JSON.parse(localStorage.getItem("ml-wishlist") ?? "[]") as WishItem[];
const list = () => wantItems(wishes(), readStudio());
const ivy = CATALOG.find(t => t.id === "c10")!;
const wish = (name: string, detail = "", link = "") => addWish({ kind: "song", name, detail, link, note: "" });
beforeEach(() => localStorage.clear());

it("shows a saved song on the list with what it takes to play it", () => {
  saveSong(ivy);
  expect(list()).toMatchObject([{ kind: "song", name: "Ivy", detail: "Frank Ocean", link: `https://open.spotify.com/track/${ivy.spotify}`, saved: "c10", song: { spotify: ivy.spotify } }]);
});

it("lists a song once when it was already there, and lends it the track to play", () => {
  wish("ivy", "Frank Ocean", "https://open.spotify.com/search/ivy");
  saveSong(ivy);
  expect(list()).toHaveLength(1);
  expect(list()[0]).toMatchObject({ name: "ivy", saved: "c10", song: { spotify: ivy.spotify } });
});

it("reads the ways a song is written down, and doesn't take an artist for a song", () => {
  expect(songOf({ id: "1", kind: "song", name: "Ivy — Frank Ocean", detail: "", link: `https://open.spotify.com/track/${ivy.spotify}`, note: "" })).toEqual({ title: "Ivy", artist: "Frank Ocean", spotify: ivy.spotify });
  expect(songOf({ id: "1", kind: "song", name: "Lady Gaga", detail: "Artist rotation", link: "", note: "" })).toBeNull();
});

it("takes a song off everywhere it is kept, leaves its playlist alone, and puts it all back", () => {
  const late = createStudioPlaylist("Late Night")!;
  wish("Ivy", "Frank Ocean"); saveSong(ivy); setInPlaylist(late.id, "c10", true);
  const back = takeOffList(list()[0]!)!;
  expect(list()).toEqual([]);
  expect(readStudio().playlists[0]!.trackIds).toEqual(["c10"]);
  expect(back()).toBe(true);
  expect(list()).toMatchObject([{ name: "Ivy", saved: "c10" }]);
  removeSaved("c10");
  expect(list()).toHaveLength(1); // the Want List's own copy is still there
});

it("files songs already on the Want List in My Songs once, even one with no artist, and doesn't bring back what was removed", () => {
  wish("Bad Romance", "Lady gaga"); wish("Work Bitch"); wish("Solange", "Artist rotation");
  fileListedSongs(new Set()); fileListedSongs(new Set());
  expect(readStudio().saved).toHaveLength(2);
  expect(list().map(x => [x.name, Boolean(x.saved)])).toEqual([["Bad Romance", true], ["Work Bitch", true], ["Solange", false]]);
  const back = removeSong(list()[0]!.saved!)!;
  fileListedSongs(new Set());
  expect(list().map(x => x.name)).toEqual(["Work Bitch", "Solange"]);
  expect(back()).toBe(true);
  expect(list().map(x => x.name)).toEqual(["Bad Romance", "Work Bitch", "Solange"]);
  expect(readStudio().saved).toHaveLength(2);
});

it("keeps a note with a saved song", () => {
  saveSong(ivy);
  noteOnList(list()[0]!, "The finale");
  expect(list()[0]!.note).toBe("The finale");
});

it("drops the line the rotation used to leave in the note box, and keeps a real note", () => {
  localStorage.setItem("ml-wishlist", JSON.stringify([{ id: "1", kind: "song", name: "Bad Romance", detail: "Lady gaga", link: "", note: "Added from your rotation. Spotify search, not a created playlist." }, { id: "2", kind: "song", name: "Dance", detail: "Slayyyter", link: "", note: "The opener" }]));
  addWish({ kind: "piece", name: "Coat", detail: "", link: "", note: "" }); // any save reads the list first
  expect(wishes().map(w => w.note)).toEqual(["", "The opener", ""]);
});

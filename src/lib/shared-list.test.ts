// @vitest-environment node
import { expect, it } from "vitest";
import { countList, packList, shareLink, unpackList, type SharedItem } from "./shared-list";

const coat: SharedItem = { kind: "piece", name: "Red coat", detail: "Maison Example. A long red coat", link: "https://www.elle.com/a", from: "Stylust: Ana Vale" };
const song: SharedItem = { kind: "song", name: "Low Tide", detail: "Ana Vale", link: "https://open.spotify.com/search/low%20tide" };

it("brings back exactly what was shared", async () => {
  expect(await unpackList(await packList([coat, { ...song, name: "Déjà vu “été”" }]))).toEqual([coat, { ...song, name: "Déjà vu “été”" }]);
});

it("never carries notes or photos", async () => {
  const mine = { ...coat, id: "1", note: "for the wedding", image: "data:image/jpeg;base64,AAAA" };
  expect(await unpackList(await packList([mine]))).toEqual([coat]);
});

it("drops links that aren't web addresses, and refuses broken codes", async () => {
  expect((await unpackList(await packList([{ ...coat, link: "javascript:alert(1)" }])))![0]!.link).toBe("");
  expect(await unpackList("not-a-list")).toBeNull();
  expect(await unpackList("")).toBeNull();
});

it("keeps a long list's address short enough to send", async () => {
  const many = Array.from({ length: 30 }, (_, i) => ({ ...coat, name: `Red coat ${i}`, link: `https://www.elle.com/fashion/story-${i}` }));
  expect((await packList(many)).length).toBeLessThan(2000);
});

it("sends one Spotify song to the page that plays it, and everything else to the list page", async () => {
  expect(await shareLink([{ ...song, link: "https://open.spotify.com/track/7cUViSSu09qI9n6HGrmDby" }], "https://site.test")).toBe("https://site.test/song/7cUViSSu09qI9n6HGrmDby");
  expect(await shareLink([song], "https://site.test")).toMatch(/^https:\/\/site\.test\/list#[\w-]+$/);
  expect(countList([coat, coat, song])).toBe("2 pieces and 1 song");
});

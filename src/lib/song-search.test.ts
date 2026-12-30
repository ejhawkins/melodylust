import { expect, it } from "vitest";
import { songsFrom } from "./song-search";

const hit = (trackName: string, artistName: string, n = 1) => ({ trackName, artistName, collectionName: "Blonde", artworkUrl100: "https://is1-ssl.mzstatic.com/a/100x100bb.jpg", trackViewUrl: `https://music.apple.com/us/album/${n}`, trackTimeMillis: 184_500 });

it("turns Apple's reply into songs with a cover, a length and a link back", () => {
  expect(songsFrom([hit("Pink + White", "Frank Ocean")])).toEqual([{ title: "Pink + White", artist: "Frank Ocean", album: "Blonde", duration: "3:04", art: "https://is1-ssl.mzstatic.com/a/600x600bb.jpg", apple: "https://music.apple.com/us/album/1" }]);
});
it("lists a song once, skips results it can't link to, and stops at the count", () => {
  const { trackViewUrl: _link, ...unlinked } = hit("Solo", "Frank Ocean", 3);
  expect(songsFrom([hit("Ivy", "Frank Ocean"), hit("Ivy", "Frank Ocean", 2), unlinked, hit("Ivy (Live)", "Frank Ocean", 4), hit("Nights", "Frank Ocean", 5)], 2).map(s => s.title)).toEqual(["Ivy", "Ivy (Live)"]);
});

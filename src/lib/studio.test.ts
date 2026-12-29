import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  CATALOG, createStudioPlaylist, deleteStudioPlaylist, importTracks, lookUpTrack, matchCatalog, NO_ARTIST, parseMusicLink, parseSongList, playlistsWith,
  readStudio, removeSaved, sameSong, saveSong, searchTracks, setInPlaylist, setInPlaylists,
} from "./studio";

describe("parseSongList", () => {
  it("reads Artist - Title lines", () => {
    expect(parseSongList("Frank Ocean - Ivy\nSZA – Kill Bill")).toEqual([{ artist: "Frank Ocean", title: "Ivy" }, { artist: "SZA", title: "Kill Bill" }]);
  });
  it("reads CSV Title,Artist and skips the header", () => {
    expect(parseSongList('Title,Artist\n"Espresso","Sabrina Carpenter"')).toEqual([{ title: "Espresso", artist: "Sabrina Carpenter" }]);
  });
  it("reads M3U EXTINF lines and skips file paths", () => {
    expect(parseSongList("#EXTM3U\n#EXTINF:200,Daft Punk - Get Lucky\nmusic/get-lucky.mp3")).toEqual([{ artist: "Daft Punk", title: "Get Lucky" }]);
  });
});

describe("parseMusicLink", () => {
  it("recognises Spotify playlists and YouTube lists", () => {
    expect(parseMusicLink("https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M?si=x")).toEqual({ source: "spotify", kind: "playlist", id: "37i9dQZF1DXcBWIGoYBM5M" });
    expect(parseMusicLink("https://youtube.com/playlist?list=PL123abc")?.kind).toBe("playlist");
    expect(parseMusicLink("https://example.com")).toBeNull();
  });
});

describe("matchCatalog", () => {
  it("keeps the Spotify id of a known song", () => {
    expect(matchCatalog([{ title: "ivy", artist: "frank ocean" }], CATALOG)[0]?.spotify).toBe("2ZWlPOoWh0626oTaHrnl2a");
  });
});

const ivy = CATALOG.find(t => t.id === "c10")!;
const titles = () => { const s = readStudio(); return s.saved.map(x => s.tracks.find(t => t.id === x.id)?.title); };
const put = (value: unknown) => localStorage.setItem("ml-studio", JSON.stringify(value));
beforeEach(() => { localStorage.clear(); vi.restoreAllMocks(); });

describe("lookUpTrack", () => {
  const reply = (body: unknown, status = 200) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;
  const id = "2ZWlPOoWh0626oTaHrnl2a";
  it("reads the title and cover from Spotify's public oEmbed, and keeps a title's own dash", async () => {
    expect(await lookUpTrack(id, async () => "Frank Ocean", reply({ title: "Ivy - Live", thumbnail_url: "https://i.scdn.co/x" })))
      .toEqual({ status: "found", song: { title: "Ivy - Live", artist: "Frank Ocean", spotify: id, pasted: true, art: "https://i.scdn.co/x" } });
  });
  it("still finds the song when its artist can't be read", async () => {
    expect(await lookUpTrack(id, async () => { throw new Error("down"); }, reply({ title: "Ivy" }))).toMatchObject({ status: "found", song: { artist: NO_ARTIST } });
  });
  it("tells a missing song from Spotify not answering", async () => {
    expect(await lookUpTrack("x", async () => null, reply({}, 404))).toEqual({ status: "missing" });
    expect(await lookUpTrack("x", async () => null, reply({}, 503))).toEqual({ status: "unavailable" });
    expect(await lookUpTrack("x", async () => null, (async () => { throw new TypeError("offline"); }) as unknown as typeof fetch)).toEqual({ status: "unavailable" });
  });
});

describe("saving a song", () => {
  it("starts with nothing saved and no playlists, whatever the catalogue holds", () => {
    expect(readStudio()).toMatchObject({ saved: [], playlists: [] });
  });
  it("saves without a playlist", () => {
    expect(saveSong(ivy)).toEqual({ status: "saved", id: "c10" });
    expect(titles()).toEqual(["Ivy"]);
    expect(readStudio().playlists).toEqual([]);
  });
  it("won't keep the same song twice, by its Spotify track or by its title and artist", () => {
    saveSong(ivy);
    expect(saveSong({ title: "Renamed", artist: "Someone", spotify: ivy.spotify! })).toEqual({ status: "already", id: "c10" });
    expect(saveSong({ title: "ivy", artist: "FRANK OCEAN" })).toEqual({ status: "already", id: "c10" });
    expect(titles()).toEqual(["Ivy"]);
  });
  it("lets a typed-in song play once its Spotify link is pasted, without a second row", () => {
    const typed = saveSong({ title: "Water", artist: "Tyla" });
    expect(saveSong({ title: "Water", artist: "Tyla", spotify: "5aIVCx5tnk0ntmdiinnYvw" }).status).toBe("already");
    const s = readStudio();
    expect(s.saved).toHaveLength(1);
    expect(s.tracks.find(t => typed.status === "saved" && t.id === typed.id)?.spotify).toBe("5aIVCx5tnk0ntmdiinnYvw");
  });
  it("says it failed, and keeps nothing, when the browser won't store it", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new DOMException("full", "QuotaExceededError"); });
    expect(saveSong(ivy)).toEqual({ status: "failed" });
    expect(createStudioPlaylist("Late")).toBeNull();
    expect(importTracks(null, [ivy])).toBeNull();
    expect(setInPlaylists(["x"], "c10", true)).toBe(false);
    vi.restoreAllMocks();
    expect(readStudio().saved).toEqual([]);
  });
});

describe("sameSong", () => {
  it("keeps versions, other artists and other alphabets apart", () => {
    const by = (title: string, artist: string) => ({ title, artist });
    expect(sameSong(by("Ivy", "Frank Ocean"), by("Ivy (Live)", "Frank Ocean"))).toBe(false);
    expect(sameSong(by("Water", "Tyla"), by("Water", "Kehlani"))).toBe(false);
    expect(sameSong(by("夜に駆ける", "YOASOBI"), by("アイドル", "YOASOBI"))).toBe(false);
    expect(sameSong(by("Water", NO_ARTIST), by("Water", NO_ARTIST))).toBe(false);
    expect(sameSong(by("Kill Bill", "SZA"), by("Kill Bill", "SZA feat. Doja Cat"))).toBe(true);
  });
});

describe("playlists", () => {
  it("adds a song once, and leaves it saved when it is taken out or the playlist goes", () => {
    saveSong(ivy);
    const late = createStudioPlaylist("Late Night")!;
    setInPlaylists([late.id], "c10", true); setInPlaylists([late.id], "c10", true);
    expect(readStudio().playlists[0]?.trackIds).toEqual(["c10"]);
    setInPlaylist(late.id, "c10", false);
    expect(titles()).toEqual(["Ivy"]);
    const back = deleteStudioPlaylist(late.id)!;
    expect(readStudio().playlists).toEqual([]);
    back();
    expect(readStudio().playlists[0]?.name).toBe("Late Night");
    expect(titles()).toEqual(["Ivy"]);
  });
  it("keeps a removed song in its playlists unless asked, and undo puts everything back in place", () => {
    for (const id of ["c1", "c10", "c4"]) saveSong(CATALOG.find(t => t.id === id)!);
    const late = createStudioPlaylist("Late")!;
    for (const id of ["c1", "c10", "c4"]) setInPlaylist(late.id, id, true);
    const before = readStudio();
    removeSaved("c10")!();
    expect(readStudio()).toEqual(before);
    removeSaved("c10");
    expect(playlistsWith(readStudio(), "c10")).toHaveLength(1);
    saveSong(ivy);
    const now = readStudio(), back = removeSaved("c10", true)!;
    expect(playlistsWith(readStudio(), "c10")).toEqual([]);
    back();
    expect(readStudio()).toEqual(now);
  });
  it("brings in a list with no playlist, counting only what was new", () => {
    saveSong(ivy);
    expect(importTracks(null, [{ title: "Ivy", artist: "Frank Ocean" }, { title: "Water", artist: "Tyla" }, { title: "Water", artist: "Tyla" }])).toEqual({ added: 1, already: 1 });
    expect(titles()).toEqual(["Ivy", "Water"]);
  });
});

describe("a collection from before saved songs", () => {
  const mine = { id: "m1", title: "Water", artist: "Tyla" };
  const old = { tracks: [...CATALOG, mine], playlists: [
    { id: "liked", name: "Liked Songs", trackIds: ["c1", "c4", "c7", "c9"], at: 1 },
    { id: "p1", name: "Runway Notes", trackIds: ["c10", "m1"], at: 50 },
  ] };
  it("keeps every playlist, and saves what the reader added but not what the page came with", () => {
    put(old);
    const s = readStudio();
    expect(s.playlists).toEqual(old.playlists);
    expect(titles()).toEqual(["Redbone", "Ivy", "Water"]);
  });
  it("is settled by the first change, so a song removed stays removed", () => {
    put(old);
    removeSaved("m1");
    expect(titles()).toEqual(["Redbone", "Ivy"]);
    expect(readStudio().playlists).toEqual(old.playlists);
  });
});

describe("searchTracks", () => {
  it("finds songs by any word of the title, artist or album, titles first", () => {
    expect(searchTracks(CATALOG, "frank ocean").map(t => t.title)).toEqual(["Pink + White", "Ivy"]);
    expect(searchTracks(CATALOG, "blonde ivy").map(t => t.title)).toEqual(["Ivy"]);
    expect(searchTracks(CATALOG, "  ")).toEqual([]);
  });
});

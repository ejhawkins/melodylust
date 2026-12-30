import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { saveSong } from "@/lib/studio";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SAMPLE_WISH } from "@/lib/featured-note";

const mocks = vi.hoisted(() => ({ evidence: vi.fn(), scout: vi.fn(), wardrobe: vi.fn() }));
vi.mock("@/lib/melodylust.functions", () => ({ searchTrackedEditorialEvidence: mocks.evidence }));
vi.mock("@/lib/scout.functions", () => ({ scoutArtistArticles: mocks.scout }));
vi.mock("@/lib/wardrobe.functions", () => ({ openWardrobe: mocks.wardrobe }));
const { Wishlist } = await import("@/components/Wishlist");

const article = (artist: string) => ({ url: `https://www.elle.com/${artist.replace(" ", "-")}`, title: `${artist} in the Low Tide video`, publication: "Elle", summary: `${artist} wore a red coat.` });
const saved = () => (JSON.parse(window.localStorage.getItem("ml-wishlist") ?? "[]") as { kind: string; name: string }[]).filter(i => i.kind === "piece").map(i => i.name);
beforeEach(() => {
  window.localStorage.clear();
  mocks.evidence.mockReset().mockResolvedValue({ articles: [], error: "" });
  mocks.scout.mockReset().mockImplementation(async ({ data }: { data: { name: string } }) => ({ status: "ok", articles: [article(data.name)], searched: true }));
  mocks.wardrobe.mockReset().mockImplementation(async ({ data }: { data: { artist: string } }) => ({ status: "ok", pieces: [
    { name: "Red coat", category: "Outerwear", designer: "Maison Example", wornBy: data.artist, detail: `${data.artist} wore a red coat`, source: article(data.artist) }] }));
  render(<Wishlist sample={SAMPLE_WISH} posters />);
});
afterEach(cleanup);
const ask = () => {
  act(() => {
    saveSong({ title: "Low Tide", artist: "Ana Vale" });
    saveSong({ title: "Gold", artist: "Cleo Hart" });
    saveSong({ title: "Read From Spotify", artist: "Dana Moss", spotify: "2ZWlPOoWh0626oTaHrnl2a", pasted: true });
  });
  fireEvent.click(screen.getByRole("button", { name: "Style my list" }));
};

it("searches every artist on the list and lays the pieces out to tick", async () => {
  expect(screen.getByText("Save the songs you like, then press Style my list.")).toBeInTheDocument();
  ask();
  const coat = await screen.findByRole("checkbox", { name: "Red coat, Ana Vale" });
  expect(await screen.findByRole("checkbox", { name: "Red coat, Cleo Hart" })).not.toBeChecked();
  expect(mocks.evidence.mock.calls.map(([call]) => call.data.query).sort()).toEqual(["Ana Vale", "Cleo Hart", "Gold by Cleo Hart", "Low Tide by Ana Vale"]);
  expect(within(screen.getByRole("region", { name: "Outerwear" })).getByText(/“Low Tide”/)).toBeInTheDocument();
  fireEvent.click(coat);
  await waitFor(() => expect(coat).toBeChecked());
  expect(saved()).toEqual(["Red coat"]);
  fireEvent.click(coat);
  await waitFor(() => expect(coat).not.toBeChecked());
  expect(saved()).toEqual([]);
});

it("keeps the other artists when one search fails, and says why", async () => {
  mocks.scout.mockImplementation(async ({ data }: { data: { name: string } }) => data.name === "Ana Vale" ? { status: "rate_limited", articles: [], searched: false } : { status: "ok", articles: [article(data.name)], searched: true });
  ask();
  expect(await screen.findByRole("checkbox", { name: "Red coat, Cleo Hart" })).toBeInTheDocument();
  expect(await screen.findByText(/Hourly search limit reached/)).toBeInTheDocument();
  expect(screen.queryByRole("checkbox", { name: "Red coat, Ana Vale" })).toBeNull();
});

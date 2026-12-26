import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { stories } from "@/data/home";
import type { EvidenceDocument } from "@/lib/melodylust-evidence";
import { emptyStyleProfile } from "@/lib/style-profile";
import { STARTER } from "@/lib/stylust-desk";
import { ArtistDesk, StarterDesk } from "./StylustDesk";
const mocks = vi.hoisted(() => ({ products: vi.fn(), style: vi.fn(), songs: vi.fn(), scout: vi.fn(), wardrobe: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/products.functions", () => ({ lookupProducts: mocks.products }));
vi.mock("@/lib/ai-style.functions", () => ({ styleArtistWithAI: mocks.style }));
vi.mock("@/lib/freqblog.functions", () => ({ lookupArtistSongs: mocks.songs }));
vi.mock("@/lib/scout.functions", () => ({ scoutArtistArticles: mocks.scout }));
vi.mock("@/lib/wardrobe.functions", () => ({ openWardrobe: mocks.wardrobe }));
vi.mock("@/lib/artist-portrait.functions", () => ({ lookupArtistPortrait: vi.fn() }));
beforeEach(() => { Object.values(mocks).forEach(m => m.mockReset()); mocks.songs.mockResolvedValue({ songs: [] }); mocks.scout.mockResolvedValue({ status: "ok", articles: [] }); mocks.wardrobe.mockResolvedValue({ status: "not_configured", pieces: [] }); window.localStorage.clear(); });
afterEach(cleanup);

const articles = [{ id: "1", url: "https://x.test/1", title: "Ana Vale on tour", publication: "Sample Paper", published_at: "2026-01-01", summary: "Ana Vale wore a velvet cape." }] as unknown as EvidenceDocument[];
const desk = (artist = true) => render(<ArtistDesk subject={{ name: "Ana Vale", genres: [], artist }} articles={articles} profile={emptyStyleProfile()} />);
const suggestion = { title: "Late set", why: "A creative interpretation.", basis: "creative", source: null, inspiration: null, pieces: [{ item: "slip dress", note: "Bias cut", brand: null }, { item: "boots", note: "Flat", brand: null }] };

it("describes the articles' pieces, links them, shows no photo, and asks no shop or stylist", async () => {
  const { container } = desk();
  expect(screen.getByRole("link", { name: /Velvet cape/ })).toHaveAttribute("href", "https://x.test/1");
  expect(screen.getByText("Ana Vale wore a velvet cape")).toBeInTheDocument();
  expect(container.querySelector("img")).toBeNull();
  expect(await screen.findByText("Described from the coverage. Not shop listings.")).toBeInTheDocument();
  expect(mocks.products).not.toHaveBeenCalled();
  expect(mocks.style).not.toHaveBeenCalled();
});

it("fills the shelves from what the search found, and opens one department at a time", async () => {
  const piece = (name: string, category: string, designer: string | null = null) => ({ name, category, designer, wornBy: "Ana Vale", detail: `The ${name}`, source: { title: "Found", publication: "Found Paper", url: "https://x.test/2" } });
  mocks.scout.mockResolvedValue({ status: "ok", articles: [{ url: "https://x.test/2", title: "Found", publication: "Found Paper", published_at: "2026-01-02", summary: "Ana Vale wore silver boots." }] });
  mocks.wardrobe.mockImplementation(async ({ data }: { data: { found: boolean } }) => ({ status: "ok", pieces: data.found ? [piece("Velvet cape", "Outerwear", "Maison Example"), piece("Silver boots", "Shoes"), piece("Red shoes", "Shoes")] : [piece("Velvet cape", "Outerwear")] }));
  desk();
  fireEvent.click(await screen.findByRole("button", { name: "Shoes 2" }));
  expect(mocks.wardrobe).toHaveBeenLastCalledWith({ data: { artist: "Ana Vale", urls: ["https://x.test/1"], found: true } });
  expect(screen.getByRole("button", { name: "Shoes 2" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("link", { name: /Silver boots/ })).toHaveAttribute("href", "https://x.test/2");
  expect(screen.queryByRole("link", { name: /Velvet cape/ })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "All 3" }));
  expect(screen.getByText("Maison Example")).toBeInTheDocument();
});

it("brings the AI stylist in only when asked, and puts its looks first", async () => {
  mocks.style.mockResolvedValue({ status: "ok", provider: "gemini", suggestions: [suggestion] });
  desk();
  fireEvent.click(screen.getByRole("button", { name: "Ask the AI stylist" }));
  expect(await screen.findByRole("heading", { name: "Late set" })).toBeInTheDocument();
  expect(screen.getByText("Bias cut", { selector: ".sd-shop p" })).toBeInTheDocument();
  expect(mocks.style).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole("button", { name: /Next idea/ }));
  expect(screen.getByRole("heading", { name: "As the articles tell it" })).toBeInTheDocument();
});

it("keeps the articles' pieces when the stylist can't answer, and lets the reader ask again", async () => {
  mocks.style.mockResolvedValue({ status: "unavailable", provider: "", suggestions: [] });
  desk(false);
  fireEvent.click(screen.getByRole("button", { name: "Ask the AI stylist" }));
  expect(await screen.findByText(/couldn’t answer just now/)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /Velvet cape/ })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Ask again" }));
  await screen.findByRole("button", { name: "Ask again" });
  expect(mocks.style).toHaveBeenCalledTimes(2);
  expect(mocks.scout).not.toHaveBeenCalled(); // a genre isn't a person to look up
});

it("saves and unsaves from the starter, opens a real story, and asks no search for anything", () => {
  const onRead = vi.fn();
  render(<StarterDesk onRead={onRead} />);
  fireEvent.click(screen.getByRole("button", { name: "Add Sculptural earrings to Want List" }));
  const saved = screen.getByRole("button", { name: /Sculptural earrings: saved/ });
  expect(saved).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(saved);
  expect(JSON.parse(window.localStorage.getItem("ml-wishlist")!)).toEqual([]);
  const story = stories.find(s => s.id === STARTER.stories[0])!;
  fireEvent.click(screen.getByRole("button", { name: new RegExp(story.title) }));
  expect(onRead).toHaveBeenCalledWith(story);
  for (const call of Object.values(mocks)) expect(call).not.toHaveBeenCalled();
});

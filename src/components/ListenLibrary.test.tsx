import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FIT_ITEMS, fitLikeKey } from "@/lib/fit-compass";
import { toggleLike } from "@/lib/likes";
import { ListenLibrary } from "./ListenLibrary";

const go = vi.hoisted(() => vi.fn());
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => go }));
vi.mock("@/lib/album-art", () => ({ useAlbumArt: () => null }));
vi.mock("@/components/ListenContents", () => ({ ListenContents: () => null }));

const no = () => {};
const library = (onFashion = no) => render(<ListenLibrary open onOpenChange={no} mix={[]} active="mix" onPlaySong={no} onPlayListSong={no} onPlayMix={no} onPlaylist={no} onWant={no} onCapsule={no} onDay={no}
  onProfile={no} onLook={no} onVideo={no} onBoard={no} onRead={no} onMatrix={no} onFashion={onFashion} />);
const matrix = () => screen.queryAllByRole("region", { name: /Style Matrix/ });

describe("the library's Moodboards", () => {
  beforeEach(() => localStorage.clear());
  afterEach(cleanup);

  it("leads with the Style Matrix, once", () => {
    library();
    expect(matrix()).toHaveLength(1);
    const block = screen.getByRole("heading", { name: "Moodboards" }).closest("li")!;
    expect(within(block).getByRole("region", { name: /Style Matrix/ })).toBe(matrix()[0]);
  });

  it("keeps it to the Moodboards tab", () => {
    library();
    fireEvent.click(screen.getByRole("button", { name: "Looks" }));
    expect(matrix()).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "Moodboards" }));
    expect(matrix()).toHaveLength(1);
  });

  it("opens the Fashion screen when the tab is chosen, not when it's let go", () => {
    const open = vi.fn(), tab = () => fireEvent.click(screen.getByRole("button", { name: "Moodboards" }));
    library(open);
    tab(); expect(open).toHaveBeenCalledOnce();
    tab(); expect(open).toHaveBeenCalledOnce();
  });

  it("files a look hearted on the full matrix here as soon as it's liked, not under Looks", () => {
    const open = vi.fn(), item = FIT_ITEMS[0]!, look = item.looks[1]!;
    library(open);
    const block = (name: string) => within(screen.getByRole("heading", { name }).closest("li")!);
    const heart = () => act(() => { toggleLike("fashion", fitLikeKey(item, look), { title: look.title, sub: item.name }); });
    expect(block("Moodboards").getByText(/Tap the heart/)).toBeVisible();
    heart();
    fireEvent.click(block("Moodboards").getByRole("button", { name: /Moodboard · The Statement Coat/ }));
    expect(open).toHaveBeenCalledOnce();
    expect(block("Moodboards").queryByText(/Tap the heart/)).toBeNull();
    expect(block("Looks").queryByText(/Monochrome/)).toBeNull();
    heart();
    expect(block("Moodboards").getByText(/Tap the heart/)).toBeVisible();
  });

  it("leaves other hearted fashion under Looks", () => {
    library();
    act(() => { toggleLike("fashion", "a-coat", { title: "A coat" }); });
    expect(within(screen.getByRole("heading", { name: "Looks" }).closest("li")!).getByText("A coat")).toBeVisible();
  });

  it("lists a saved house, which opens its page", () => {
    toggleLike("house", "levis", { title: "Levi’s", sub: "Runway & films" });
    library();
    fireEvent.click(screen.getByRole("button", { name: /Levi’s House · Runway & films/ }));
    expect(go).toHaveBeenCalledWith({ to: "/house/$id", params: { id: "levis" } });
  });
});

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FIT_ITEMS, fitWish } from "@/lib/fit-compass";
import { castStyleVote, getStyleVotes } from "@/lib/style-votes.functions";
import { addWish, readWishes } from "@/lib/wishlist";
import { FitCompassRail, FitCompassWidget } from "./FitCompassWidget";

vi.mock("@/lib/album-art", () => ({ useAlbumArt: () => null }));
vi.mock("@/lib/style-votes.functions", () => ({ castStyleVote: vi.fn(), getStyleVotes: vi.fn() }));

const item = FIT_ITEMS[0]!;
const picked = () => screen.getAllByRole("radio").filter(tile => tile.getAttribute("aria-checked") === "true").map(tile => tile.dataset["look"]);

describe("the Style Matrix in the library", () => {
  beforeEach(() => localStorage.clear());
  afterEach(cleanup);

  it("names each tile by its look and place on the axes", () => {
    render(<FitCompassWidget onOpen={() => {}} />);
    expect(screen.getAllByRole("radio").map(tile => tile.textContent)).toEqual(["02", "03", "01", "04"]);
    expect(screen.getByRole("radio", { name: "Look 02: Monochrome — Polished, After dark" })).toBeChecked();
  });

  it("moves the pick with the arrow keys as one tab stop, and leaves the key alone at the edge", () => {
    const { container } = render(<FitCompassWidget onOpen={() => {}} />);
    const board = screen.getByRole("radiogroup");
    expect(fireEvent.keyDown(board, { key: "ArrowUp" })).toBe(true);
    expect(fireEvent.keyDown(board, { key: "ArrowDown" })).toBe(false);
    expect(picked()).toEqual(["suede"]);
    fireEvent.keyDown(board, { key: "ArrowRight" });
    expect(picked()).toEqual(["offduty"]);
    expect(document.activeElement).toHaveAttribute("data-look", "offduty");
    expect(screen.getAllByRole("radio").filter(tile => tile.tabIndex === 0)).toHaveLength(1);
    expect(container.querySelector(".fcw-foot")).toHaveTextContent("Off-dutyRunway — La Femme");
  });

  it("never plays the picked look's song", () => {
    const { container } = render(<FitCompassWidget onOpen={() => {}} />);
    fireEvent.click(screen.getByRole("radio", { name: /With colour/ }));
    expect(container.querySelector("iframe, audio, video")).toBeNull();
    expect(screen.queryByRole("button", { name: /play/i })).toBeNull();
  });

  it("keeps and drops a look on the shared Want List without casting a vote", () => {
    render(<FitCompassWidget onOpen={() => {}} />);
    const keep = screen.getByRole("button", { name: "Keep Monochrome on your Want List" });
    fireEvent.click(keep);
    expect(readWishes()).toMatchObject([fitWish(item, item.looks[1]!)]);
    expect(keep).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(keep);
    expect(readWishes()).toEqual([]);
    expect(castStyleVote).not.toHaveBeenCalled(); expect(getStyleVotes).not.toHaveBeenCalled();
  });

  it("shows a look the full board saved as already kept", () => {
    render(<FitCompassWidget onOpen={() => {}} />);
    act(() => { addWish(fitWish(item, item.looks[1]!)); });
    expect(screen.getByRole("button", { name: "Keep Monochrome on your Want List" })).toHaveAttribute("aria-pressed", "true");
  });

  it("opens the full matrix from the header and from the folded rail", () => {
    const open = vi.fn();
    render(<><FitCompassWidget onOpen={open} /><FitCompassRail onOpen={open} /></>);
    fireEvent.click(screen.getByRole("button", { name: "Open the full Style Matrix" }));
    fireEvent.click(screen.getByRole("button", { name: "Open the Style Matrix" }));
    expect(open).toHaveBeenCalledTimes(2);
  });
});

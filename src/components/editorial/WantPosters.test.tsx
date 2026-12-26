import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SAMPLE_WISH } from "@/lib/featured-note";
import { addWish } from "@/lib/wishlist";

vi.mock("@/lib/melodylust.functions", () => ({ searchTrackedEditorialEvidence: vi.fn() }));
const { Wishlist } = await import("@/components/Wishlist");

const stored = () => JSON.parse(window.localStorage.getItem("ml-wishlist") ?? "[]") as { kind: string; name: string; note: string; image?: string }[];
const board = (name: string) => screen.getByRole("region", { name });
const save = (kind: "piece" | "song", name: string, more = {}) => act(() => { addWish({ kind, name, detail: "", link: "", note: "", ...more }); });

describe("Want List and Play List posters", () => {
  beforeEach(() => { window.localStorage.clear(); render(<Wishlist sample={SAMPLE_WISH} posters />); });
  afterEach(cleanup);

  it("adds fashion to the Want List and music to the Play List", () => {
    fireEvent.change(screen.getByLabelText("What do you want?"), { target: { value: "silver trench coat" } });
    fireEvent.submit(screen.getByLabelText("What do you want?"));
    fireEvent.change(screen.getByLabelText("What do you want to hear?"), { target: { value: "Work Bitch" } });
    fireEvent.submit(screen.getByLabelText("What do you want to hear?"));
    expect(stored().map(item => [item.kind, item.name])).toEqual([["piece", "silver trench coat"], ["song", "Work Bitch"]]);
    expect(within(board("Want List")).getByRole("button", { name: "silver trench coat" })).toBeInTheDocument();
    expect(within(board("Want List")).queryByRole("button", { name: "Work Bitch" })).toBeNull();
    expect(within(board("Play List")).getByRole("button", { name: "Work Bitch" })).toBeInTheDocument();
  });

  it("shows what is already saved, latest standing first, and never a photo", () => {
    save("piece", "Wool coat"); save("piece", "Red shoe", { image: "https://cdn-images.farfetch-contents.com/1.jpg" });
    const list = within(board("Want List")).getByRole("list", { name: "Your Want List" });
    expect(within(list).getAllByRole("button").map(line => [line.getAttribute("aria-label"), line.getAttribute("aria-pressed")])).toEqual([["Red shoe", "true"], ["Wool coat", "false"]]);
    expect(within(board("Want List")).queryAllByRole("img")).toHaveLength(0);
  });

  it("says so when a piece is already listed", () => {
    save("piece", "Wool coat");
    fireEvent.change(screen.getByLabelText("What do you want?"), { target: { value: "Wool coat" } });
    fireEvent.submit(screen.getByLabelText("What do you want?"));
    expect(screen.getByText("Wool coat is already on your Want List.")).toBeInTheDocument();
    expect(stored()).toHaveLength(1);
  });

  it("keeps a note with its piece and shows it in the square", () => {
    save("piece", "Wool coat");
    fireEvent.blur(screen.getByLabelText("Your note on Wool coat"), { target: { value: "Size 8, belted" } });
    expect(stored()[0]!.note).toBe("Size 8, belted");
    expect(within(screen.getByRole("list", { name: "Your pieces, one square each" })).getByText("Size 8, belted")).toBeInTheDocument();
  });

  it("takes only the standing piece off, and keeps the rest", async () => {
    save("piece", "Wool coat"); save("piece", "Red shoe"); save("song", "Work Bitch");
    fireEvent.click(within(board("Want List")).getByRole("button", { name: "Wool coat" }));
    fireEvent.click(screen.getByRole("button", { name: "Take Wool coat off the list" }));
    await waitFor(() => expect(stored().map(item => item.name)).toEqual(["Red shoe", "Work Bitch"]));
  });

  it("opens with the labelled sample, which can be kept", () => {
    expect(within(board("Want List")).getByText("Sample piece")).toBeInTheDocument();
    expect(stored()).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: `Keep the sample ${SAMPLE_WISH.name} on your Want List` }));
    expect(stored().map(item => item.name)).toEqual([SAMPLE_WISH.name]);
  });

  it("holds the latest eight until asked for all", () => {
    for (let n = 1; n <= 10; n++) save("piece", `Coat ${n}`);
    const lines = () => within(within(board("Want List")).getByRole("list", { name: "Your Want List" })).getAllByRole("button");
    expect(lines()).toHaveLength(8);
    fireEvent.click(screen.getByRole("button", { name: "Show all 10" }));
    expect(lines()).toHaveLength(10);
  });
});

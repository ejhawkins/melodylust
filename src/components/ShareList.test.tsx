import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { WishItem } from "@/lib/wishlist";

vi.mock("@/lib/shared-list", async original => ({ ...(await original<typeof import("@/lib/shared-list")>()), shareLink: vi.fn(async (items: WishItem[], origin: string) => `${origin}/list#${items.map(i => i.id).join("-")}`) }));
const { ShareList } = await import("./ShareList");

const items: WishItem[] = [
  { id: "coat", kind: "piece", name: "Red coat", detail: "", link: "", note: "" },
  { id: "boots", kind: "piece", name: "Black boots", detail: "", link: "", note: "" },
  { id: "tide", kind: "song", name: "Low Tide", detail: "", link: "", note: "" },
];
const share = vi.fn(async (_: { url: string }) => {});
beforeEach(() => { share.mockClear(); Object.defineProperty(navigator, "share", { value: share, configurable: true }); });
afterEach(cleanup);
const send = async (label: string, url: string) => {
  const button = await screen.findByRole("button", { name: label });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
  await waitFor(() => expect(share).toHaveBeenLastCalledWith(expect.objectContaining({ url: expect.stringMatching(new RegExp(`/list#${url}$`)) })));
};

it("shares everything, the fashion, the playlist or a single thing from one button", async () => {
  render(<ShareList items={items} />);
  fireEvent.click(screen.getByRole("button", { name: "Share" }));
  await send("Share 2 pieces and 1 song", "tide-boots-coat");
  expect(screen.getByTitle("The page your link opens").getAttribute("src")).toMatch(/\/list#tide-boots-coat$/);
  fireEvent.click(screen.getByRole("button", { name: "Fashion 2" }));
  await send("Share 2 pieces", "boots-coat");
  fireEvent.click(screen.getByRole("button", { name: "Playlist 1" }));
  await send("Share 1 song", "tide");
  fireEvent.click(within(screen.getByRole("list", { name: "On your list" })).getByRole("checkbox", { name: /Low Tide/ }));
  expect(screen.getByRole("button", { name: "Pick something to share" })).toBeDisabled();
});

it("has nothing to share until something is saved", () => {
  render(<ShareList items={[]} />);
  expect(screen.getByRole("button", { name: "Share" })).toBeDisabled();
});

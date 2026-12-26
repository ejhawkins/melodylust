import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { EXAMPLE_LOOK } from "@/lib/look-photo";
import { ERAS } from "@/lib/runway-radio";
import { LookResult } from "./LookResult";
import { PhotoPanel } from "./PhotoPanel";

const mocks = vi.hoisted(() => ({ read: vi.fn(), find: vi.fn(), prepare: vi.fn(), playEra: vi.fn() }));
vi.mock("@/lib/look-photo.functions", () => ({ readLookPhoto: mocks.read, findLookArticles: mocks.find }));
vi.mock("@/lib/photo-file", () => ({ PHOTO_TYPES: "image/jpeg", preparePhoto: mocks.prepare }));
vi.mock("@tanstack/react-router", () => ({ Link: ({ to, children }: { to: string; children: React.ReactNode }) => <a href={to}>{children}</a> }));
vi.mock("./EditorialPlayer", () => ({ usePlayer: () => ({ era: null, playing: false, positionMs: 0, playEra: mocks.playEra }) }));
vi.mock("./StylustDesk", async () => {
  const month = () => "Jan 2026";
  return { month, DeskHead: ({ name }: { name: string }) => <h3>{name}</h3>, WantButton: ({ item }: { item: { name: string } }) => <button>Save {item.name}</button>,
    List: ({ items, status }: { items: { key: string; title: string }[]; status?: string }) => <div>{items.map(i => <p key={i.key}>{i.title}</p>)}{status}</div> };
});
beforeEach(() => {
  Object.values(mocks).forEach(m => m.mockReset());
  mocks.find.mockResolvedValue({ ok: true, articles: [] }); mocks.prepare.mockResolvedValue({ photo: "data:image/jpeg;base64,AAAA" });
  HTMLDialogElement.prototype.showModal = function () { this.open = true; }; HTMLDialogElement.prototype.close = function () { this.open = false; };
});
afterEach(cleanup);

const panel = () => { const onLook = vi.fn(), onClose = vi.fn(); render(<PhotoPanel open onClose={onClose} onLook={onLook} />); return { onLook, onClose }; };
const pick = async () => { fireEvent.change(screen.getByTestId("library"), { target: { files: [new File(["x"], "a.jpg", { type: "image/jpeg" })] } }); return screen.findByAltText("The photo you chose"); };

it("sends a photo only when asked to read it", async () => {
  mocks.read.mockResolvedValue({ status: "ok", pieces: EXAMPLE_LOOK });
  const { onLook } = panel();
  expect(screen.getByRole("button", { name: "Read this look" })).toBeDisabled();
  await pick();
  expect(mocks.read).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Read this look" }));
  await vi.waitFor(() => expect(onLook).toHaveBeenCalledWith(EXAMPLE_LOOK, false));
});

it("says plainly when it can't read one, and drops an answer that was cancelled", async () => {
  mocks.read.mockResolvedValueOnce({ status: "not_configured" });
  const { onLook } = panel();
  await pick();
  fireEvent.click(screen.getByRole("button", { name: "Read this look" }));
  expect(await screen.findByText(/isn’t connected yet/)).toBeInTheDocument();
  let answer!: (value: unknown) => void;
  mocks.read.mockReturnValueOnce(new Promise(resolve => { answer = resolve; }));
  fireEvent.click(screen.getByRole("button", { name: "Read this look" }));
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  answer({ status: "ok", pieces: EXAMPLE_LOOK });
  await Promise.resolve(); await Promise.resolve();
  expect(onLook).not.toHaveBeenCalled();
});

it("shows the pieces with no photo, matches a sound without playing it, and lets a visitor fix a piece", async () => {
  const { container } = render(<LookResult pieces={EXAMPLE_LOOK} example onAgain={() => {}} />);
  expect(container.querySelector("img")).toBeNull();
  expect(screen.getByText("Designer not identified.")).toBeInTheDocument();
  expect(screen.getByText(/do not have a source for this show/)).toBeInTheDocument();
  expect(await screen.findByText("No articles about this look yet.")).toBeInTheDocument();
  expect(mocks.find).toHaveBeenLastCalledWith({ data: { garments: ["coat", "dress", "boots"], makers: [] } });
  expect(mocks.playEra).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: /^Play / }));
  expect(mocks.playEra).toHaveBeenCalledWith(ERAS.find(e => e.name === "Post-Punk")!.tracks);
  fireEvent.click(screen.getByRole("button", { name: "Not right? Fix Coat" }));
  fireEvent.change(screen.getByLabelText("Piece"), { target: { value: "Cape" } });
  fireEvent.change(screen.getByLabelText(/Tags/), { target: { value: "Red, wool, red" } });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(screen.getByRole("heading", { name: "Cape" })).toBeInTheDocument();
  expect(screen.getByRole("list", { name: "Cape: tags" })).toHaveTextContent("redwool");
});

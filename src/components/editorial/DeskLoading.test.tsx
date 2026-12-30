import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { DeskLoading } from "./DeskLoading";

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

it("says each step once and hides the drawing from screen readers", () => {
  const { container, rerender } = render(<DeskLoading name="Ana Vale" step="starting" />);
  expect(screen.getByRole("status")).toBeEmptyDOMElement(); // on the page before its words are
  act(() => { vi.advanceTimersByTime(150); });
  expect(screen.getByRole("status")).toHaveTextContent("Looking up Ana Vale…");
  rerender(<DeskLoading name="Ana Vale" step="searching" />);
  act(() => { vi.advanceTimersByTime(150); });
  expect(screen.getByRole("status")).toHaveTextContent(/Searching \d+ magazine sites…/);
  expect(container.querySelector(".sd-wait")).toHaveAttribute("aria-hidden", "true");
});

it("doesn't claim to search magazines for a genre", () => {
  const { container } = render(<DeskLoading name="Post-punk" step="reading" magazines={false} />);
  expect(container).not.toHaveTextContent("magazine");
});

import { useRef } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { sampleSteps, useSampleSearches } from "./use-sample-searches";

const SAMPLES = ["Usher", "Pop"];
let show: (on: boolean) => void;
const motion = (ok: boolean) => vi.stubGlobal("matchMedia", () => ({ matches: ok }));
function Box({ idle = true }: { idle?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  useSampleSearches(ref, SAMPLES, idle);
  return <input ref={ref} aria-label="Search" placeholder="Artist, song or genre" />;
}
const words = () => (screen.getByLabelText("Search") as HTMLInputElement).placeholder;
beforeEach(() => {
  vi.useFakeTimers(); motion(true);
  vi.stubGlobal("IntersectionObserver", class {
    constructor(cb: (e: { isIntersecting: boolean }[]) => void) { show = on => cb([{ isIntersecting: on }]); }
    observe() {} disconnect() {}
  });
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

it("types and wipes each sample, then rests", () => {
  const text = sampleSteps(SAMPLES, "Rest").map(s => s.text);
  expect(text.slice(0, 5)).toEqual(["U", "Us", "Ush", "Ushe", "Usher"]);
  expect(text).toContain("Pop");
  expect(text.at(-1)).toBe("Rest");
});

it("waits to be seen, plays once, and ends on the box's own words", () => {
  render(<Box />);
  act(() => { vi.advanceTimersByTime(5000); });
  expect(words()).toBe("Artist, song or genre");
  act(() => { show(true); vi.advanceTimersByTime(900 + 65 * 4 + 10); });
  expect(words()).toBe("Usher");
  act(() => { vi.advanceTimersByTime(20_000); });
  expect(words()).toBe("Artist, song or genre");
  expect(vi.getTimerCount()).toBe(0);
});

it("stops when the box is pressed, and never starts under reduced motion or while a search is in it", () => {
  const { unmount } = render(<Box />);
  act(() => { show(true); vi.advanceTimersByTime(1100); });
  expect(words()).not.toBe("Artist, song or genre");
  fireEvent.focus(screen.getByLabelText("Search"));
  act(() => { vi.advanceTimersByTime(5000); });
  expect(words()).toBe("Artist, song or genre");
  unmount();
  show = () => { throw new Error("should not be watching"); };
  motion(false);
  render(<Box />);
  expect(() => show(true)).toThrow();
  cleanup(); motion(true);
  render(<Box idle={false} />);
  expect(() => show(true)).toThrow();
});

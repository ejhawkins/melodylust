// The masthead's scroll: MELODYLUST shrinks from the full column into the header's logo, one continuous element.
// CSS drives it from the scroll position (keyframes eh-mark-dock); this measures where it starts and where it lands.
import { useEffect, useRef, useState } from "react";

const NATIVE = "(animation-timeline: scroll()) and (animation-range: 0% 100%)";

export function useDockingMark() {
  const mark = useRef<HTMLHeadingElement>(null);   // the full-size wordmark, in the page's flow
  const flight = useRef<HTMLSpanElement>(null);    // its fixed double, the one that's seen
  const strap = useRef<HTMLParagraphElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const logo = useRef<HTMLAnchorElement>(null);    // where it lands
  const [docked, setDocked] = useState(false);
  const [open, setOpen] = useState(true); // the header's menu and sound rows
  const [live, setLive] = useState(false);

  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const native = CSS.supports(NATIVE);
    let land = 1, dx = 0, dy = 0, scale = 1, turn = window.scrollY, top = 0;

    const onScroll = () => {
      const y = window.scrollY;
      setDocked(y >= land * 0.9);
      // Open through the top area, folded from the first step down past it, and open again on the way up.
      if (y <= top) { setOpen(true); turn = y - 9; }
      else if (Math.abs(y - turn) > 8) { setOpen(y < turn); turn = y; }
      if (native || still.matches || !flight.current) return;
      const p = Math.min(1, Math.max(0, window.scrollY / land));
      flight.current.style.transform = `translate(${dx * p}px, ${dy * p}px) scale(${1 + (scale - 1) * p})`;
    };
    const measure = () => {
      const [m, f, s, b, l] = [mark.current, flight.current, strap.current, bar.current, logo.current];
      if (!m || !f || !s || !b || !l) return;
      const text = document.createRange();
      text.selectNodeContents(m);
      const from = { left: text.getBoundingClientRect().left, top: m.getBoundingClientRect().top + window.scrollY };
      const word = l.firstElementChild!.getBoundingClientRect(), edge = b.getBoundingClientRect();
      const size = parseFloat(getComputedStyle(m).fontSize);
      scale = parseFloat(getComputedStyle(l).fontSize) / size;
      dx = word.left - from.left;
      dy = word.top - edge.top - from.top; // against the bar's own top, so it doesn't matter whether the bar is showing
      // It lands just as the strapline reaches the bar, so the page seems to press the word up into the header.
      land = Math.max(1, s.getBoundingClientRect().top + window.scrollY - edge.height - 12);
      f.style.cssText = `left:${from.left}px;top:${from.top}px;font-size:${size}px;--dx:${dx}px;--dy:${dy}px;--scale:${scale};--land:${land}px`;
      const stack = document.querySelector(".eh-stack");
      top = stack ? stack.getBoundingClientRect().bottom + window.scrollY : land + 480;
      setLive(!still.matches);
      onScroll();
    };

    measure();
    const resized = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    if (mark.current) resized?.observe(mark.current);
    if (bar.current) resized?.observe(bar.current);
    void document.fonts?.ready.then(measure);
    window.addEventListener("scroll", onScroll, { passive: true });
    still.addEventListener("change", measure);
    return () => { resized?.disconnect(); window.removeEventListener("scroll", onScroll); still.removeEventListener("change", measure); };
  }, []);

  return { mark, flight, strap, bar, logo, docked, open, live };
}

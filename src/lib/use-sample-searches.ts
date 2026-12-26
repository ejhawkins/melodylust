import { useEffect, type RefObject } from "react";

/** The box's text at each step: every sample typed, held, then wiped; the resting words last. `wait` is in milliseconds. */
export function sampleSteps(samples: readonly string[], rest: string): { text: string; wait: number }[] {
  return [...samples.flatMap(sample => {
    const letters = [...sample];
    return [
      ...letters.map((_, i) => ({ text: letters.slice(0, i + 1).join(""), wait: i === letters.length - 1 ? 1500 : 65 })),
      ...letters.map((_, i) => ({ text: letters.slice(0, letters.length - 1 - i).join(""), wait: i === letters.length - 1 ? 260 : 24 })),
    ];
  }), { text: rest, wait: 0 }];
}

/** Types sample searches into an empty search box's placeholder. Runs once each time the box comes into view, and stops for good
 *  when it is pressed. Written straight to the input, so a letter never re-renders the desk. Nothing moves under reduced motion. */
export function useSampleSearches(ref: RefObject<HTMLInputElement | null>, samples: readonly string[], idle: boolean) {
  useEffect(() => {
    const input = ref.current;
    if (!input || !idle || typeof IntersectionObserver === "undefined" || !window.matchMedia?.("(prefers-reduced-motion: no-preference)").matches) return;
    const rest = input.placeholder;
    const steps = sampleSteps(samples, rest);
    let timer = 0;
    const stop = () => { window.clearTimeout(timer); input.placeholder = rest; };
    const play = (at: number) => {
      const step = steps[at];
      if (!step) return;
      input.placeholder = step.text;
      timer = window.setTimeout(play, step.wait, at + 1);
    };
    const seen = new IntersectionObserver(entries => {
      stop();
      if (entries.at(-1)?.isIntersecting) timer = window.setTimeout(play, 900, 0);
    }, { threshold: 1 });
    const press = () => { seen.disconnect(); stop(); };
    seen.observe(input);
    input.addEventListener("focus", press);
    return () => { press(); input.removeEventListener("focus", press); };
  }, [ref, samples, idle]);
}

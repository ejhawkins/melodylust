// Section 02's posters: each piece of the formula acted out in type instead of photographed. The skirt holds still while
// everything above it moves, the top keeps changing face, the shoe's echoes come back, the odd detail dangles, the finish
// rises. Decorative: the card's heading and note say the same thing in words. Still by default; styles.css adds the motion.
import type { CSSProperties } from "react";
import type { FormulaItem } from "@/lib/editorial-home";

const at = (i: number) => ({ "--i": i }) as CSSProperties;

/** One line of type running past without a seam: two identical halves, slid by exactly one. */
function Run({ text, face, i }: { text: string; face: string; i: number }) {
  return <span className="eh-kin-run" data-face={face} style={at(i)}>
    {[0, 1].map(half => <span key={half}>{[0, 1, 2, 3].map(n => <span key={n}>{text}</span>)}</span>)}
  </span>;
}

/** Four words turning over in one line; the first repeats at the end so the turn never jumps back. */
function Roll({ words }: { words: readonly string[] }) {
  return <span className="eh-kin-roll"><span>{[...words, words[0]].map((w, i) => <span key={i}>{w}</span>)}</span></span>;
}

export function KineticPiece({ poster, no }: { poster: FormulaItem["poster"]; no: string }) {
  const { move, word, lines } = poster;
  return <div className="eh-kin" data-move={move} aria-hidden="true">
    <span className="eh-kin-no">{no}</span>
    {move === "hold" && <>
      <span className="eh-kin-runs">{lines.map((l, i) => <Run key={l} text={l} i={i} face={["hammer", "serif", "xxx"][i % 3]!} />)}</span>
      <span className="eh-kin-word" data-face="xxx">{word}</span>
    </>}
    {move === "swap" && <>
      <Roll words={lines} />
      {["xxx", "serif", "hammer"].map((face, i) => <span key={face} className="eh-kin-word" data-face={face} style={at(i)}>{word}</span>)}
    </>}
    {move === "echo" && <>
      <span className="eh-kin-years"><span data-face="hammer">{lines[0]}</span> <span data-face="serif">{lines[1]}</span> <span data-face="xxx">{lines[2]}</span></span>
      {[4, 3, 2, 1, 0].map(i => <span key={i} className="eh-kin-word" data-face="hammer" style={at(i)}>{word}</span>)}
    </>}
    {move === "swing" && <>
      <span className="eh-kin-hang">{[...word].map((ch, i) => <span key={i} style={at(i)}><span data-face={["hammer", "serif", "xxx"][i % 3]}>{ch}</span></span>)}</span>
      <span className="eh-kin-foot" data-face="serif">{lines[0]}</span>
    </>}
    {move === "rise" && <>
      <Roll words={lines} />
      <span className="eh-kin-word" data-face="xxx">{[...word].map((ch, i) => <span key={i} style={at(i)}>{ch}</span>)}</span>
    </>}
  </div>;
}

// Turns a silhouette from a show's AI notes into the lines of a type card. Only splits the phrase; no wording is added.

export type LookWords = { before: string[]; word: string; after: string };

const CONNECTOR = /^(over|under|with|without|in|into|of|on|onto|from|for|atop|beneath|through)$/i;

/** "straight tunic tops over narrow trousers" → tunic tops set big, what they go over kept after them:
 *  { before: ["straight", "tunic"], word: "tops", after: "over narrow trousers" }. Read in order, it is the phrase again. */
export function lookWords(phrase: string): LookWords {
  const words = phrase.trim().split(/\s+/).filter(Boolean);
  let cut = words.findIndex((word, i) => i > 0 && CONNECTOR.test(word));
  if (cut < 0) cut = words.length;
  // "flares puddling over shoes": the verb belongs with what follows it.
  else if (cut > 1 && /ing$/i.test(words[cut - 1]!)) cut -= 1;
  return { before: words.slice(0, Math.max(0, cut - 1)), word: words[cut - 1] ?? '', after: words.slice(cut).join(' ') };
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
/** What a look is called on the Want List: up to its garment, so a name cut short there still says what it is. */
export function lookName(phrase: string): string {
  const { before, word } = lookWords(phrase);
  return capital([...before, word].join(' ').replace(/,/g, '')); // a comma would end the title there
}

/** Shares words out over at most `most` lines, in order, keeping the longest line as short as it can be. */
export function runLines(words: string[], most: number): string[] {
  if (words.length <= most) return words;
  const length = (from: number, to: number) => words.slice(from, to).join(' ').length;
  const split = (from: number, lines: number): { cost: number; cuts: number[] } => {
    if (lines === 1) return { cost: length(from, words.length), cuts: [] };
    let best = { cost: Infinity, cuts: [] as number[] };
    for (let at = from + 1; at <= words.length - lines + 1; at += 1) {
      const rest = split(at, lines - 1);
      const cost = Math.max(length(from, at), rest.cost);
      if (cost < best.cost) best = { cost, cuts: [at, ...rest.cuts] };
    }
    return best;
  };
  const cuts = [0, ...split(0, most).cuts, words.length];
  return cuts.slice(1).map((to, i) => words.slice(cuts[i], to).join(' '));
}

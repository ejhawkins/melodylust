// What a product's poster says when there is no photo: the garment big, the rest of its name small. No wording is invented.

/** "Double-breasted blazer" → { word: "blazer", rest: "Double-breasted" }. The garment is the name's last real word, so a
 *  trailing size or number ("Boots No. 5") doesn't take its place. */
export function posterWords(name: string): { word: string; rest: string } {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const at = parts.map(part => /^\p{L}[\p{L}\p{M}'’-]{2,}$/u.test(part)).lastIndexOf(true);
  const i = at < 0 ? parts.length - 1 : at;
  return { word: parts[i] ?? "", rest: parts.filter((_, n) => n !== i).join(" ") };
}

/** How big a word has to be to fill its box, and how far to stretch it upright to reach the top (never squashed, never more
 *  than `most`). `width` is the word's width at a font size of 1px; `cap` is its capital height at the same size. */
export function posterFit(width: number, box: { width: number; height: number }, cap = 0.7, most = 1.6): { size: number; stretch: number } {
  if (!(width > 0 && box.width > 0 && box.height > 0)) return { size: 0, stretch: 1 };
  const size = Math.min(box.width / width, box.height / cap);
  return { size, stretch: Math.min(most, Math.max(1, box.height / (size * cap))) };
}

// The Want List as a link. The list itself travels in the part of the address after the "#", which browsers never send to a
// server, so nothing is stored anywhere. Notes and uploaded photos are the reader's own and are left out.
import { z } from "zod";
import { spotifyTrackId } from "./album-art";
import type { WishItem } from "./wishlist";

export type SharedItem = Pick<WishItem, "kind" | "name" | "detail" | "link" | "from">;
export const MAX_SHARED = 60;
/** The name of the frame that shows the page inside the Share window. */
export const PREVIEW = "melodylust-share-preview";
const MAX_BYTES = 120_000;

const text = (max: number) => z.string().transform(value => value.trim().slice(0, max));
const row = z.tuple([z.union([z.literal(0), z.literal(1)]), text(160).pipe(z.string().min(1)), text(260), z.string().max(1000), text(120)]);
/** Only web addresses: a link someone made by hand can't carry anything that runs. */
const webLink = (link: string) => { try { return /^https?:$/.test(new URL(link).protocol) ? link : ""; } catch { return ""; } };

const toBase64Url = (bytes: Uint8Array) => btoa(Array.from(bytes, b => String.fromCharCode(b)).join("")).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromBase64Url = (code: string) => Uint8Array.from(atob(code.replace(/-/g, "+").replace(/_/g, "/")), ch => ch.charCodeAt(0));

async function through(bytes: Uint8Array, stream: GenericTransformStream) {
  const writer = (stream.writable as WritableStream<Uint8Array>).getWriter();
  void writer.write(bytes).then(() => writer.close()).catch(() => {});
  const reader = (stream.readable as ReadableStream<Uint8Array>).getReader(), parts: Uint8Array[] = [];
  let size = 0;
  for (let next = await reader.read(); !next.done; next = await reader.read()) {
    size += next.value.length;
    if (size > MAX_BYTES) { await reader.cancel(); throw new Error("That list is too long."); }
    parts.push(next.value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const part of parts) { out.set(part, at); at += part.length; }
  return out;
}

export async function packList(items: readonly SharedItem[]) {
  const rows = items.slice(0, MAX_SHARED).map(i => [i.kind === "piece" ? 0 : 1, i.name.slice(0, 160), i.detail.slice(0, 260), webLink(i.link).slice(0, 1000), (i.from ?? "").slice(0, 120)]);
  return toBase64Url(await through(new TextEncoder().encode(JSON.stringify(rows)), new CompressionStream("deflate-raw")));
}

/** The list in a link, or null when the link is broken. */
export async function unpackList(code: string): Promise<SharedItem[] | null> {
  try {
    const raw: unknown = JSON.parse(new TextDecoder().decode(await through(fromBase64Url(code), new DecompressionStream("deflate-raw"))));
    if (!Array.isArray(raw)) return null;
    const items = raw.slice(0, MAX_SHARED).flatMap((entry): SharedItem[] => {
      const parsed = row.safeParse(entry);
      if (!parsed.success) return [];
      const [kind, name, detail, link, from] = parsed.data;
      return [{ kind: kind === 0 ? "piece" : "song", name, detail, link: webLink(link), ...(from ? { from } : {}) }];
    });
    return items.length ? items : null;
  } catch { return null; }
}

/** The address to send. One Spotify song on its own already has a page that plays it. */
export async function shareLink(items: readonly SharedItem[], origin: string) {
  const [only] = items, track = items.length === 1 && only?.kind === "song" ? spotifyTrackId(only.link) : null;
  return track ? `${origin}/song/${track}` : `${origin}/list#${await packList(items)}`;
}

/** "3 pieces and 1 song" */
export function countList(items: readonly Pick<WishItem, "kind">[]) {
  const pieces = items.filter(i => i.kind === "piece").length, songs = items.length - pieces;
  return [pieces && `${pieces} ${pieces === 1 ? "piece" : "pieces"}`, songs && `${songs} ${songs === 1 ? "song" : "songs"}`].filter(Boolean).join(" and ");
}

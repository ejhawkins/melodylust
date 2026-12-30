// Style Notes: a reader's own take on the current issue. Client-safe rules shared by the form, the server and the page, so a
// note is checked, stored and shown the same way everywhere. A note needs words, an angle and something in the issue to
// connect to; a song and photos are extras. Rows live in `styling_notes` beside the older photographed looks and the
// Listening Room's film opinions, and all three are read through the helpers here.
import { z } from "zod";
import { ISSUE_NUMBER, leadStory, portraitStory, quoteStory } from "./editorial-home";
import { RUNWAY_TOPICS, topicLabel } from "./runway-opinion";
import type { StylingNoteView } from "./styling-notes.functions";

export const ANGLES = {
  "personal-take": { one: "Personal take", many: "Personal takes", prompt: "What is your take on this story or look?" },
  "styling-spin": { one: "Styling spin", many: "Styling spins", prompt: "How would you wear it differently?" },
  "sound-connection": { one: "Sound connection", many: "Sound connections", prompt: "What song does it bring to mind, and why?" },
} as const;
export type Angle = keyof typeof ANGLES;
export const ANGLE_IDS = Object.keys(ANGLES) as [Angle, ...Angle[]];

/** Parts of an issue a note can connect to. The id is stored with the note, so it carries its issue and is never reused: when
 *  the issue turns over, add the new parts and keep these, so older notes still say what they were about. */
export type Connection = { label: string; issue: string; href: string; story?: number };
export const CONNECTIONS: Readonly<Record<string, Connection>> = {
  "issue-01": { label: "Issue 01 as a whole", issue: "01", href: "/home" },
  "issue-01-lead": { label: leadStory.title, issue: "01", href: "/home#eh-lead-title", story: leadStory.id },
  "issue-01-shop": { label: "Shop the Sound", issue: "01", href: "/home#eh-shop-title" },
  "issue-01-portrait": { label: portraitStory.title, issue: "01", href: "/home#eh-grid-title", story: portraitStory.id },
  "issue-01-quote": { label: quoteStory.title, issue: "01", href: "/home#eh-grid-title", story: quoteStory.id },
  "issue-01-radio": { label: "Runway Radio", issue: "01", href: "/home#eh-radio-title" },
};
/** What the form offers: the parts of the issue on the stands now. */
export const currentConnections = Object.entries(CONNECTIONS).filter(([, c]) => c.issue === ISSUE_NUMBER);
export const isConnection = (id: string) => Object.hasOwn(CONNECTIONS, id);

export const NOTE_LIMITS = { titleMin: 3, titleMax: 120, viewMin: 10, viewMax: 2000, nameMax: 60, songMax: 160, artistMax: 120, whyMax: 500, photos: 4, photoBytes: 8 * 1024 * 1024 } as const;
const L = NOTE_LIMITS;

/** The words of a note, as typed. */
export const styleNoteWords = z.object({
  angle: z.enum(ANGLE_IDS, { errorMap: () => ({ message: "Choose the angle your note takes." }) }),
  title: z.string().trim().min(L.titleMin, "Give your note a title of at least 3 characters.").max(L.titleMax),
  view: z.string().trim().min(L.viewMin, "Say a little more: at least 10 characters.").max(L.viewMax),
  connection: z.string().refine(isConnection, "Choose what your note is about."),
  songTitle: z.string().trim().max(L.songMax).default(""),
  songArtist: z.string().trim().max(L.artistMax).default(""),
  songReason: z.string().trim().max(L.whyMax).default(""),
});
export type StyleNoteWords = z.input<typeof styleNoteWords>;
/** A song is optional, but half of one can't be published. */
const wholeSong = (note: { songTitle: string; songArtist: string; songReason: string }, ctx: z.RefinementCtx) => {
  if ((note.songArtist || note.songReason) && !note.songTitle) ctx.addIssue({ code: "custom", path: ["songTitle"], message: "Add the song’s title, or clear the song." });
  if (note.songTitle && !note.songArtist) ctx.addIssue({ code: "custom", path: ["songArtist"], message: "Add the artist, or clear the song." });
};

/** What the server accepts. */
export const styleNoteInput = styleNoteWords.extend({
  id: z.string().uuid().optional(),
  displayName: z.string().trim().min(1, "Add the name to publish under.").max(L.nameMax),
  tags: z.array(z.string().trim().min(1).max(30)).max(8).default([]),
  photoPaths: z.array(z.string().min(1).max(500)).max(L.photos).default([]),
  photoAlts: z.array(z.string().trim().min(3).max(240)).max(L.photos).default([]),
}).strict().superRefine((note, ctx) => {
  wholeSong(note, ctx);
  if (note.photoPaths.length !== note.photoAlts.length) ctx.addIssue({ code: "custom", path: ["photoAlts"], message: "Every photo needs a description." });
});
export type StyleNoteInput = z.output<typeof styleNoteInput>;

export type NoteField = keyof StyleNoteWords;
/** The first problem per field, for the form to show beside each one. */
export function noteErrors(words: StyleNoteWords): Partial<Record<NoteField, string>> {
  const parsed = styleNoteWords.superRefine(wholeSong).safeParse(words);
  const errors: Partial<Record<NoteField, string>> = {};
  for (const issue of parsed.success ? [] : parsed.error.issues) errors[issue.path[0] as NoteField] ??= issue.message;
  return errors;
}

/** The row a note is stored as: owned by its author and always waiting for review, edits included. */
export const styleNoteRow = (note: StyleNoteInput, ownerId: string) => ({
  owner_id: ownerId, kind: "style_note", status: "pending" as const, angle: note.angle, topic: note.connection,
  author_display_name: note.displayName, title: note.title, styling_idea: note.view, extra_notes: "",
  tags: [...new Set(note.tags.map(tag => tag.toLowerCase()))],
  song_track: note.songTitle, song_artist: note.songArtist, song_reason: note.songReason,
  photo_paths: note.photoPaths, photo_alts: note.photoAlts,
});

/** Whether every photo sits in its author's own folder, with no way round it. */
export const ownsPhotos = (paths: readonly string[], userId: string) => paths.every(path => path.startsWith(`${userId}/`) && !path.includes("..") && path.split("/").length === 2);

type Row = Pick<StylingNoteView, "kind" | "topic"> & { angle?: string };
/** A note's angle. Photographed looks came before angles and were written as styling ideas; film opinions are takes. */
export function angleOf(note: Row): Angle {
  if (note.angle && Object.hasOwn(ANGLES, note.angle)) return note.angle as Angle;
  return note.kind === "runway_opinion" ? "personal-take" : "styling-spin";
}
/** What a note is about, or null for the older looks, which never named anything. */
export function connectionOf(note: Row): Connection | null {
  if (note.kind === "runway_opinion") return Object.hasOwn(RUNWAY_TOPICS, note.topic) ? { label: topicLabel(note.topic), issue: "", href: "/listening-room" } : null;
  return isConnection(note.topic) ? CONNECTIONS[note.topic]! : null;
}
export const songOfNote = (note: Pick<StylingNoteView, "song_track" | "song_artist">) => note.song_track.trim() ? { title: note.song_track, artist: note.song_artist } : null;

/** The published note an editor chose, if any; the newest choice wins. */
export function featuredOf<T extends { status: string; featured_at?: string | null }>(notes: readonly T[]): T | null {
  return notes.filter(n => n.status === "approved" && n.featured_at).sort((a, b) => b.featured_at!.localeCompare(a.featured_at!))[0] ?? null;
}

/** Cuts at a word so an excerpt never ends mid-word. */
export function excerptOf(text: string, max = 170): string {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max).replace(/[\s,;:.–—-]+\S*$/, "")}…` : flat;
}

/** A photo's caption, or nothing where the description was filled in by the form rather than the reader. */
export const captionOf = (alt: string | undefined) => alt && !/, photo \d$|^Photo \d with /.test(alt) ? alt : "";
export const photoAlt = (caption: string, title: string, n: number) => caption.trim().length >= 3 ? caption.trim() : `Photo ${n} with “${title.trim()}”`;

/** The words of an unsent note, kept for this tab only, so signing in or closing the form doesn't lose them. */
const DRAFT = "ml-style-note-draft";
const draftShape = z.object({ angle: z.string(), title: z.string(), view: z.string(), connection: z.string(), songTitle: z.string(), songArtist: z.string(), songReason: z.string() });
export type NoteDraft = z.output<typeof draftShape>;
export function readDraft(): NoteDraft | null {
  try { return draftShape.parse(JSON.parse(window.sessionStorage.getItem(DRAFT) ?? "")); } catch { return null; }
}
export function keepDraft(draft: NoteDraft | null) {
  try {
    if (draft && (draft.title.trim() || draft.view.trim())) window.sessionStorage.setItem(DRAFT, JSON.stringify(draft));
    else window.sessionStorage.removeItem(DRAFT);
  } catch { /* no tab storage: the open form still holds it */ }
}

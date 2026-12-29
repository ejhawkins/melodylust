// The guided story's Opinions step features a real Styling Note: the newest approved one,
// shaped into a short pull quote with its author, song and first photo. Until a note is
// approved (or while Style Notes can't be reached) the house stylist's note stands in.
import type { StylingNoteView } from "./styling-notes.functions";

export type FeaturedNote = {
  kicker: string;
  quote: string;
  by: string;
  song: string | null;
  image: string | null;
  alt: string;
  fromReaders: boolean;
};

export const HOUSE_NOTE: FeaturedNote = {
  kicker: "Style note",
  quote: "Leather like you're late for soundcheck, straight denim, one gold detail. Let the bassline finish the look.",
  by: "Melodylust stylist, on the street in Paris",
  song: null,
  image: null,
  alt: "",
  fromReaders: false,
};

const sample = (id: string, note: Pick<StylingNoteView, "angle" | "topic" | "title" | "styling_idea"> & Partial<StylingNoteView>): StylingNoteView => ({
  id: `sample-${id}`, owner_id: "", status: "approved", kind: "style_note", extra_notes: "", featured_at: null, author_display_name: "Melodylust",
  tags: [], song_artist: "", song_track: "", song_reason: "", photo_paths: [], photo_alts: [], photo_urls: [],
  rejection_reason: null, reviewed_at: null, reviewed_by: null, created_at: "2026-12-11T00:00:00Z", updated_at: "2026-12-11T00:00:00Z", ...note,
});
/** Samples shown on the Editorial Home, each labelled as one, until a reader's note is published. The house wrote them, one per
 *  angle; they are never stored. The first goes with Section 02's Prada SS27 skirt and the lead story's opener. */
export const SAMPLE_STYLE_NOTES: readonly StylingNoteView[] = [
  sample("skirt", { angle: "styling-spin", topic: "issue-01-shop", title: "One skirt. A different life after dark.",
    styling_idea: "I would keep the skirt and change the mood: a soft knit by day, an open shirt after dark. Black pumps both times, and one odd detail, like a tiny bag held instead of carried.",
    song_artist: "Malcolm McLaren", song_track: "Madam Butterfly (Un Bel Dì Vedremo)", song_reason: "Opera over a drum machine: it has the same old-meets-new trick." }),
  sample("soundtrack", { angle: "personal-take", topic: "issue-01-lead", title: "The soundtrack changed the silhouette.",
    styling_idea: "I’ve always dressed to how music makes me feel, not just what I’m doing. Read the lead story with the record on and the clothes look sharper." }),
  sample("old-new", { angle: "sound-connection", topic: "issue-01-radio", title: "Old meets new.",
    styling_idea: "Hearing the past in the present makes me reach for unexpected pieces: a mod coat, then something far too shiny under it." }),
];

const QUOTE_MAX = 150;

/** Cut long ideas at a word boundary so the quote fits the card. */
const clamp = (text: string, max: number) => {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max).replace(/[\s,;:.-]+\S*$/, "")}…` : flat;
};

export function featuredNote(notes: readonly StylingNoteView[] | null | undefined): FeaturedNote {
  const note = notes?.find(n => n.status === "approved" && n.styling_idea.trim().length > 0);
  if (!note) return HOUSE_NOTE;
  const photo = note.photo_urls.findIndex(Boolean);
  return {
    kicker: "Featured style note",
    quote: clamp(note.styling_idea, QUOTE_MAX),
    by: `${note.author_display_name.trim() || "A reader"}, in Style Notes`,
    song: note.song_track ? `${note.song_track} — ${note.song_artist}` : null,
    image: photo >= 0 ? note.photo_urls[photo] ?? null : null,
    alt: (photo >= 0 ? note.photo_alts[photo] : "") || note.title,
    fromReaders: true,
  };
}

/** The Editorial Home's sample Want List piece, shown (labelled as a sample) while the reader's Pieces column is empty.
 *  It is Section 02's skirt, so the sample, the carousel and the sample Styling Note tell one story. */
export const SAMPLE_WISH = {
  kind: "piece" as const,
  name: "Narrow knee-length skirt in soft yellow",
  detail: "Inspired by Prada SS27",
  link: "",
  note: "The constant in the SS27 formula: keep the skirt, change the top.",
  from: "Sample · Shop the sound",
  image: "https://images.unsplash.com/photo-1644389983031-033b450acb58?auto=format&fit=crop&w=800&h=1000&q=80",
  alt: "Woman in a floral shirt and pale yellow knee-length pencil skirt against a yellow wall",
};


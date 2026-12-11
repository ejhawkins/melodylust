// The guided story's Opinions step features a real Styling Note: the newest approved one,
// shaped into a short pull quote with its author, song and first photo. Until a note is
// approved (or while Styling Notes can't be reached) the house stylist's note stands in.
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
  by: "Melody Lust stylist, on the street in Paris",
  song: null,
  image: null,
  alt: "",
  fromReaders: false,
};

/** The Editorial Home's sample Styling Note, shown (and labelled as a sample) until a reader's note is approved.
 *  Written by the house, not a reader: it pairs Section 02's Prada SS27 formula with the lead story's opener. */
export const SAMPLE_STYLING_NOTE: StylingNoteView = {
  id: "sample-prada-ss27", owner_id: "", status: "approved", kind: "look", topic: "", extra_notes: "",
  author_display_name: "Melody Lust stylist",
  title: "One skirt, every mood",
  styling_idea: "Keep the skirt still: a narrow, knee-length one in a soft yellow. Change only the top. A striped-trim V-neck for the office, a bra top under an open shirt for the night. Black pumps both times, and one odd detail, like a tiny bag held instead of carried.",
  tags: ["Prada SS27", "pencil skirt", "day to night"],
  song_artist: "Malcolm McLaren", song_track: "Madam Butterfly (Un Bel Dì Vedremo)",
  song_reason: "Prada opened SS27 on it: opera over a drum machine, the same old-meets-new trick as a 2007 heel with a 2027 top.",
  photo_paths: [], photo_alts: ["Woman in a floral shirt and pale yellow knee-length pencil skirt against a yellow wall"],
  photo_urls: ["https://images.unsplash.com/photo-1644389983031-033b450acb58?auto=format&fit=crop&w=800&h=1000&q=80"],
  rejection_reason: null, reviewed_at: null, reviewed_by: null, created_at: "2026-12-11T00:00:00Z", updated_at: "2026-12-11T00:00:00Z",
};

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
    by: `${note.author_display_name.trim() || "A reader"}, in Styling Notes`,
    song: `${note.song_track} — ${note.song_artist}`,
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


# Style Notes: how it flows

The readers' section of the issue, on `/home#styling-notes`.

```
READ     Style Notes ─ All notes · Personal takes · Styling spins · Sound connections
           └ Read note ─ whole opinion · photos · song · part of the issue it links to
                          └ Save note (this device) · Add to Want List (separate)

WRITE    Write a note ─ angle · title · point of view · part of the issue
           ├ + song (optional)   + photos (optional, up to 4)
           └ Preview note ─ exactly what would be public
                ├ Back to edit
                └ Submit for review ─ asks a visitor to sign in here, not before

REVIEW   In review ─ editor ─┬ Published ─ on the page (an editor may feature one)
                             └ Changes requested, with the reason ─ Edit ─ In review again
         My notes shows the author each status. Editing a published note takes it off the page until reviewed.
```

| When this happens | The reader sees | What is kept |
| --- | --- | --- |
| Notes are loading | Text-shaped placeholders | |
| Nothing published yet | "The first perspective could be yours." and labelled samples | |
| Notes can't be loaded | "The notes couldn't be loaded." and Retry, never the empty message | |
| Something is missing | A message at each field; the first one gets focus | Everything typed |
| The form is closed or the reader signs in | "Here are the words you hadn't sent." next time | Words, for this tab |
| Sending fails | "…it isn't in review. Everything you wrote is still here" | Words and photos; half-finished uploads are removed |

## Where things live

- Rules shared by form, server and page: `src/lib/style-notes.ts` (angles, what a note can connect to, limits, the stored row)
- Page: `src/components/StylingNotes.tsx`, `StyleNoteParts.tsx`; form: `StyleNoteComposer.tsx`
- Server: `src/lib/styling-notes.functions.ts`; database: `drizzle/migrations/0016_style_notes.sql`
- Samples: `src/lib/featured-note.ts`. They are never stored and disappear once a reader's note is published.

New issue: change `ISSUE_NUMBER`, add its parts to `CONNECTIONS`, and leave the old ones so older notes still say what they were about.

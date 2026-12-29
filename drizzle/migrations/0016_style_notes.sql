-- Style Notes: a reader's take on the current issue, where the words are enough. Adds the `style_note` kind beside the older
-- photographed looks and the film opinions. It names its `angle`, keeps what it is about in `topic` (an id from
-- src/lib/style-notes.ts), and may carry a song, photos, both or neither. `featured_at` is an editor's choice.
-- Existing rows and every ownership, submission and review policy stay as they are.
ALTER TABLE public.styling_notes
  ADD COLUMN angle text NOT NULL DEFAULT '' CHECK (angle IN ('', 'personal-take', 'styling-spin', 'sound-connection')),
  ADD COLUMN featured_at timestamptz;

ALTER TABLE public.styling_notes DROP CONSTRAINT IF EXISTS styling_notes_kind_check;
ALTER TABLE public.styling_notes
  ADD CONSTRAINT styling_notes_kind_check CHECK (kind IN ('look', 'runway_opinion', 'style_note')),
  ADD CONSTRAINT styling_notes_style_note_complete CHECK (kind <> 'style_note' OR (
    angle <> '' AND topic <> '' AND extra_notes = ''
    AND (song_track = '') = (song_artist = '') AND (song_track <> '' OR song_reason = ''))),
  ADD CONSTRAINT styling_notes_angle_kind CHECK (kind = 'style_note' OR angle = ''),
  -- Authors can only write pending rows, so only a moderator can feature a note, and only a published one.
  ADD CONSTRAINT styling_notes_featured_published CHECK (featured_at IS NULL OR status = 'approved');

-- As before, and a note that leaves publication (its author edited it, or it was turned back) stops being featured.
CREATE OR REPLACE FUNCTION public.sync_note_review_metadata()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  new.updated_at = now();
  IF new.status <> 'approved' THEN
    new.featured_at = NULL;
  END IF;
  IF new.status = 'pending' THEN
    new.reviewed_at = NULL;
    new.reviewed_by = NULL;
    new.rejection_reason = NULL;
  ELSIF new.status IS DISTINCT FROM old.status THEN
    new.reviewed_at = now();
  END IF;
  RETURN new;
END;
$$;

-- A stylist's page lists their Style Notes with their looks.
CREATE OR REPLACE FUNCTION public.get_stylist_profile(_board_id text)
RETURNS TABLE (bio text, inspirations text, portfolio jsonb, notes jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH o AS (SELECT s.owner_id FROM public.style_boards s WHERE s.id = _board_id AND s.status = 'approved')
  SELECT coalesce(p.bio, ''), coalesce(p.inspirations, ''), coalesce(p.portfolio, '[]'::jsonb),
    (SELECT coalesce(jsonb_agg(jsonb_build_object('title', n.title, 'idea', n.styling_idea, 'tags', n.tags,
        'artist', n.song_artist, 'track', n.song_track, 'reason', n.song_reason, 'createdAt', n.created_at) ORDER BY n.created_at DESC), '[]'::jsonb)
     FROM public.styling_notes n WHERE n.owner_id = o.owner_id AND n.status = 'approved' AND n.kind IN ('look', 'style_note'))
  FROM o LEFT JOIN public.profiles p ON p.id = o.owner_id
$$;
REVOKE ALL ON FUNCTION public.get_stylist_profile(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_stylist_profile(text) TO anon, authenticated, service_role;

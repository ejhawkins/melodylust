import { describe, expect, it } from 'vitest';
import { featuredNote, HOUSE_NOTE, SAMPLE_STYLING_NOTE, SAMPLE_WISH } from './featured-note';
import type { StylingNoteView } from './styling-notes.functions';

const note = (over: Partial<StylingNoteView> = {}): StylingNoteView => ({
  id: '0b6f5c2e-7d0e-4c55-9a59-2f6a3c1d9e10', owner_id: 'u1', status: 'approved',
  author_display_name: 'Maya R.', title: 'Camel coat, loud headphones',
  styling_idea: 'A camel coat over a grey hoodie, straight denim and loafers. Big headphones, small earrings.',
  tags: ['fall'], song_artist: 'Billie Eilish', song_track: 'CHIHIRO', song_reason: 'Slow build, soft layers.',
  photo_paths: ['u1/a.jpg'], photo_alts: ['Camel coat over a grey hoodie'], photo_urls: ['https://example.supabase.co/a.jpg?token=1'],
  kind: 'look', topic: '', extra_notes: '',
  rejection_reason: null, reviewed_at: '2026-10-18T09:00:00Z', reviewed_by: 'mod', created_at: '2026-10-18T08:00:00Z', updated_at: '2026-10-18T09:00:00Z',
  ...over,
});

describe('featuredNote', () => {
  it('features the first approved note with its author, song and photo', () => {
    expect(featuredNote([note()])).toEqual({
      kicker: 'Featured style note',
      quote: 'A camel coat over a grey hoodie, straight denim and loafers. Big headphones, small earrings.',
      by: 'Maya R., in Styling Notes',
      song: 'CHIHIRO — Billie Eilish',
      image: 'https://example.supabase.co/a.jpg?token=1',
      alt: 'Camel coat over a grey hoodie',
      fromReaders: true,
    });
  });

  it('shortens a long idea at a word so it fits the card', () => {
    const long = 'Layer a cropped leather jacket over a slip dress, then a long cardigan over both, '.repeat(4);
    const { quote } = featuredNote([note({ styling_idea: long })]);
    expect(quote.length).toBeLessThanOrEqual(151);
    expect(quote.endsWith('…')).toBe(true);
    expect(quote).not.toMatch(/\s…$/);
  });

  it('skips notes that are not approved', () => {
    expect(featuredNote([note({ status: 'pending' }), note({ author_display_name: 'Jo', status: 'approved' })]).by).toBe('Jo, in Styling Notes');
  });

  it('keeps the house note when there is nothing to feature', () => {
    expect(featuredNote([])).toBe(HOUSE_NOTE);
    expect(featuredNote(null)).toBe(HOUSE_NOTE);
    expect(featuredNote([note({ status: 'rejected' })])).toBe(HOUSE_NOTE);
  });

  it('leaves the photo to the page when a note has none that loaded', () => {
    expect(featuredNote([note({ photo_urls: [''] })])).toMatchObject({ image: null, alt: 'Camel coat, loud headphones' });
  });
});

describe('SAMPLE_STYLING_NOTE', () => {
  it('is a house look, not a reader, with one described photo and a song', () => {
    expect(SAMPLE_STYLING_NOTE.author_display_name).toBe('Melody Lust stylist');
    expect(SAMPLE_STYLING_NOTE.owner_id).toBe('');
    expect(SAMPLE_STYLING_NOTE.kind).toBe('look');
    expect(SAMPLE_STYLING_NOTE.photo_urls).toHaveLength(1);
    expect(SAMPLE_STYLING_NOTE.photo_urls[0]).toMatch(/^https:\/\/images\.unsplash\.com\//);
    expect(SAMPLE_STYLING_NOTE.photo_alts[0]).toBeTruthy();
    expect(SAMPLE_STYLING_NOTE.song_track).toBeTruthy();
  });
});

describe('SAMPLE_WISH', () => {
  it('is a labelled sample piece with a described photo and no shop link', () => {
    expect(SAMPLE_WISH.kind).toBe('piece');
    expect(SAMPLE_WISH.from).toMatch(/^Sample/);
    expect(SAMPLE_WISH.link).toBe('');
    expect(SAMPLE_WISH.image).toMatch(/^https:\/\/images\.unsplash\.com\//);
    expect(SAMPLE_WISH.alt).toBeTruthy();
  });
});

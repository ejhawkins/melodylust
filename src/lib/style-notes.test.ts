import { afterEach, describe, expect, it } from 'vitest';
import { ANGLE_IDS, angleOf, captionOf, connectionOf, CONNECTIONS, currentConnections, excerptOf, featuredOf, keepDraft, noteErrors, ownsPhotos, photoAlt, readDraft, songOfNote, styleNoteInput, styleNoteRow } from './style-notes';

const words = { angle: 'personal-take' as const, title: 'The coat got braver', view: 'I wore it to the shop and it felt like a stage.', connection: 'issue-01-lead' };
const input = { ...words, displayName: 'Ama' };

describe('what a Style Note needs', () => {
  it('is complete with words, an angle and a connection: no song, no photo', () => {
    expect(noteErrors(words)).toEqual({});
    expect(styleNoteInput.parse(input)).toMatchObject({ songTitle: '', songArtist: '', photoPaths: [], photoAlts: [], tags: [] });
  });
  it('says what is missing, field by field', () => {
    expect(Object.keys(noteErrors({ ...words, title: ' a ', view: 'short', connection: 'issue-99' })).sort()).toEqual(['connection', 'title', 'view']);
    expect(noteErrors({ ...words, angle: 'gossip' as never })).toHaveProperty('angle');
  });
  it('takes a whole song or none', () => {
    expect(noteErrors({ ...words, songTitle: 'Teardrop' })).toHaveProperty('songArtist');
    expect(noteErrors({ ...words, songArtist: 'Massive Attack' })).toHaveProperty('songTitle');
    expect(noteErrors({ ...words, songReason: 'The bass.' })).toHaveProperty('songTitle');
    expect(noteErrors({ ...words, songTitle: 'Teardrop', songArtist: 'Massive Attack' })).toEqual({});
    expect(styleNoteInput.safeParse({ ...input, songTitle: 'Teardrop' }).success).toBe(false);
  });
  it('takes up to four photos, each described, and nothing the form does not send', () => {
    const with4 = { ...input, photoPaths: ['u/1', 'u/2', 'u/3', 'u/4'], photoAlts: ['one', 'two', 'three', 'four'] };
    expect(styleNoteInput.safeParse(with4).success).toBe(true);
    expect(styleNoteInput.safeParse({ ...with4, photoAlts: ['one'] }).success).toBe(false);
    expect(styleNoteInput.safeParse({ ...with4, photoPaths: [...with4.photoPaths, 'u/5'], photoAlts: [...with4.photoAlts, 'five'] }).success).toBe(false);
    expect(styleNoteInput.safeParse({ ...input, status: 'approved' }).success).toBe(false);
    expect(styleNoteInput.safeParse({ ...input, displayName: ' ' }).success).toBe(false);
  });
  it('accepts only photos from the author’s own folder', () => {
    expect(ownsPhotos(['u1/a.jpg'], 'u1')).toBe(true);
    expect(ownsPhotos([], 'u1')).toBe(true);
    for (const path of ['u2/a.jpg', 'u1/../u2/a.jpg', 'u1x/a.jpg', 'u1/u2/a.jpg']) expect(ownsPhotos([path], 'u1'), path).toBe(false);
  });
});

describe('how a note is stored and read back', () => {
  const row = styleNoteRow(styleNoteInput.parse({ ...input, tags: ['Coat', 'coat'] }), 'u1');
  it('belongs to its author, waits for review and keeps its connection', () => {
    expect(row).toMatchObject({ owner_id: 'u1', kind: 'style_note', status: 'pending', angle: 'personal-take', topic: 'issue-01-lead', song_track: '', photo_paths: [], tags: ['coat'] });
    expect(angleOf(row)).toBe('personal-take');
    expect(connectionOf(row)).toBe(CONNECTIONS['issue-01-lead']);
    expect(songOfNote(row)).toBeNull();
  });
  it('gives older contributions a sensible place', () => {
    expect(angleOf({ kind: 'look', topic: '' })).toBe('styling-spin');
    expect(connectionOf({ kind: 'look', topic: '' })).toBeNull();
    expect(angleOf({ kind: 'runway_opinion', topic: 'thom-browne-fw17' })).toBe('personal-take');
    expect(connectionOf({ kind: 'runway_opinion', topic: 'thom-browne-fw17' })?.label).toContain('Thom Browne');
  });
  it('offers only parts of the current issue, all under ids the database takes', () => {
    expect(currentConnections.length).toBeGreaterThan(1);
    for (const [id, c] of currentConnections) { expect(id).toMatch(/^[a-z0-9-]{1,80}$/); expect(c.label).toBeTruthy(); }
    expect(ANGLE_IDS).toHaveLength(3);
  });
  it('features only what an editor chose and is still published', () => {
    const note = (status: string, featured_at: string | null) => ({ status, featured_at });
    expect(featuredOf([note('approved', null)])).toBeNull();
    expect(featuredOf([note('pending', '2026-12-01')])).toBeNull();
    const newest = note('approved', '2026-12-02');
    expect(featuredOf([note('approved', '2026-12-01'), newest])).toBe(newest);
  });
  it('cuts excerpts at a word and never passes off a filled-in description as a caption', () => {
    expect(excerptOf('one two three four', 10)).toBe('one two…');
    expect(excerptOf('short')).toBe('short');
    expect(captionOf(photoAlt('', 'My coat', 1))).toBe('');
    expect(captionOf(photoAlt('By the window', 'My coat', 1))).toBe('By the window');
  });
});

describe('the unsent draft', () => {
  afterEach(() => window.sessionStorage.clear());
  const draft = { ...words, songTitle: '', songArtist: '', songReason: '' };
  it('is kept for the tab, cleared on request and ignored when empty or broken', () => {
    keepDraft(draft); expect(readDraft()).toEqual(draft);
    keepDraft({ ...draft, title: '', view: ' ' }); expect(readDraft()).toBeNull();
    window.sessionStorage.setItem('ml-style-note-draft', '{"title":1}'); expect(readDraft()).toBeNull();
  });
});

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ANGLE_IDS } from './style-notes';

const read = (file: string) => readFileSync(resolve(process.cwd(), 'drizzle/migrations', file), 'utf8');
const sql = read('0016_style_notes.sql'), code = sql.replace(/--.*$/gm, '');

describe('the Style Notes migration', () => {
  it('is in the journal', () => {
    expect((JSON.parse(read('meta/_journal.json')) as { entries: unknown[] }).entries[16]).toMatchObject({ idx: 16, tag: '0016_style_notes' });
  });
  it('knows every angle the form offers', () => {
    for (const angle of ANGLE_IDS) expect(code).toContain(`'${angle}'`);
  });
  it('asks a note for an angle and a connection, not for a song or a photo', () => {
    const rule = /styling_notes_style_note_complete CHECK \(([\s\S]*?)\)\),/.exec(code)![1]!;
    expect(rule).toMatch(/angle <> '' AND topic <> ''/);
    expect(rule).not.toMatch(/photo/);
    expect(rule).toMatch(/\(song_track = ''\) = \(song_artist = ''\)/);
  });
  it('features published notes only', () => {
    expect(code).toMatch(/featured_at IS NULL OR status = 'approved'/);
  });
  it('leaves rows, ownership and review policies alone', () => {
    expect(code).not.toMatch(/POLICY|ROW LEVEL SECURITY|DELETE FROM|DROP (TABLE|COLUMN|TRIGGER)|UPDATE public/i);
  });
});

import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StylingNoteView } from '@/lib/styling-notes.functions';

const getSession = vi.fn(), upload = vi.fn(), removePhotos = vi.fn();
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  auth: { getSession: () => getSession(), getUser: async () => ({ data: { user: { id: 'u1' } } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }) },
  storage: { from: () => ({ upload: (...a: unknown[]) => upload(...a), remove: (...a: unknown[]) => removePhotos(...a) }) },
} }));
const list = vi.fn(), workspace = vi.fn(), save = vi.fn(), del = vi.fn(), review = vi.fn(), feature = vi.fn();
vi.mock('@/lib/styling-notes.functions', () => ({
  listApprovedStylingNotes: () => list(), getStylingNotesWorkspace: () => workspace(), saveStylingNote: (a: unknown) => save(a), deleteStylingNote: (a: unknown) => del(a), reviewStylingNote: (a: unknown) => review(a), featureStylingNote: (a: unknown) => feature(a), saveRunwayOpinion: vi.fn(),
}));
vi.mock('@/lib/google-sign-in', () => ({ availableGoogleFlow: async () => null, signInWithGoogle: vi.fn() }));
vi.mock('@tanstack/react-start', async original => ({ ...(await original<object>()), useServerFn: (fn: unknown) => fn }));
const { StylingNotes } = await import('./StylingNotes');
const { SAMPLE_STYLE_NOTES } = await import('@/lib/featured-note');

const note = (over: Partial<StylingNoteView> = {}): StylingNoteView => ({
  id: 'n1', owner_id: '', author_display_name: 'Ama', title: 'The coat got braver', styling_idea: 'I wore it to the shop and it felt like a stage.', tags: [], song_artist: '', song_track: '', song_reason: '', photo_paths: [], photo_alts: [], photo_urls: [],
  status: 'approved', rejection_reason: null, reviewed_at: null, reviewed_by: null, created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z', kind: 'style_note', topic: 'issue-01-lead', extra_notes: '', angle: 'personal-take', featured_at: null, ...over,
});
const visitor = () => getSession.mockResolvedValue({ data: { session: null } });
const member = (own: StylingNoteView[] = [], more: object = {}) => { getSession.mockResolvedValue({ data: { session: { user: { id: 'u1' } } } }); workspace.mockResolvedValue({ displayName: 'Ama', canModerate: false, own, queue: [], ...more }); };
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const type = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => { visitor(); list.mockResolvedValue({ notes: [] }); removePhotos.mockResolvedValue({}); URL.createObjectURL = () => 'blob:photo'; URL.revokeObjectURL = () => {}; });
afterEach(() => { cleanup(); vi.clearAllMocks(); window.sessionStorage.clear(); window.localStorage.clear(); });

const openForm = async () => { fireEvent.click((await screen.findAllByRole('button', { name: 'Write a note' }))[0]!); await screen.findByRole('dialog'); };
const writeNote = () => { type('Note title', 'Opera made it louder'); type('Your point of view', 'The coat looked different once the voice came in.'); };

describe('reading Style Notes', () => {
  it('tells loading, nothing published and couldn’t load apart, and tries again', async () => {
    list.mockRejectedValueOnce(new Error('down'));
    render(<StylingNotes samples={SAMPLE_STYLE_NOTES} />);
    expect(screen.getByText('Loading Style Notes')).toBeInTheDocument();
    expect(await screen.findByText('The notes couldn’t be loaded.')).toBeInTheDocument();
    expect(screen.queryByText('The first perspective could be yours.')).toBeNull();
    fireEvent.click(button('Retry'));
    expect(await screen.findByText('The first perspective could be yours.')).toBeInTheDocument();
    expect(screen.queryByText('The notes couldn’t be loaded.')).toBeNull();
  });

  it('labels samples, and drops them once a reader is published', async () => {
    const { unmount } = render(<StylingNotes samples={SAMPLE_STYLE_NOTES} />);
    expect(await screen.findAllByText(/Sample, written by us/)).toHaveLength(SAMPLE_STYLE_NOTES.length);
    expect(screen.queryByRole('button', { name: /^Save note/ })).toBeNull();
    unmount();
    list.mockResolvedValue({ notes: [note()] });
    render(<StylingNotes samples={SAMPLE_STYLE_NOTES} />);
    expect(await screen.findByText('The coat got braver')).toBeInTheDocument();
    expect(screen.queryByText(/Sample, written by us/)).toBeNull();
  });

  it('features a note only when an editor chose it', async () => {
    list.mockResolvedValue({ notes: [note(), note({ id: 'n2', title: 'Second look' })] });
    const { container, unmount } = render(<StylingNotes />);
    await screen.findByText('Second look');
    expect(container.querySelector('[data-lead="true"]')).toBeNull();
    unmount();
    list.mockResolvedValue({ notes: [note(), note({ id: 'n2', title: 'Second look', featured_at: '2026-12-02' })] });
    const again = render(<StylingNotes />);
    await screen.findByText('Second look');
    expect(within(again.container.querySelector<HTMLElement>('[data-lead="true"]')!).getByText('Second look')).toBeInTheDocument();
  });

  it('filters by angle and opens the whole note with what it is about', async () => {
    const long = `${'The coat again. '.repeat(20)}And the very last line.`;
    list.mockResolvedValue({ notes: [note({ styling_idea: long }), note({ id: 'n2', title: 'Second look', angle: 'sound-connection', song_track: 'Teardrop', song_artist: 'Massive Attack' })] });
    render(<StylingNotes />);
    await screen.findByText('Second look');
    fireEvent.click(button('Personal takes'));
    expect(button('Personal takes')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByText('Second look')).toBeNull();
    expect(screen.queryByText(/very last line/)).toBeNull();
    fireEvent.click(button(/^Read note/));
    const dialog = within(await screen.findByRole('dialog'));
    expect(dialog.getByText(/very last line/)).toBeInTheDocument();
    expect(dialog.getByText(/a personal opinion, not something we have reported/)).toBeInTheDocument();
    expect(dialog.queryByRole('button', { name: /Play/ })).toBeNull();
    fireEvent.click(dialog.getAllByRole('button', { name: 'Close' })[0]!); // the shared spare one is hidden by the stylesheet
    await waitFor(() => expect(button(/^Read note/)).toHaveFocus());
  });

  it('saves a note to this device and shows it under My notes', async () => {
    list.mockResolvedValue({ notes: [note()] });
    render(<StylingNotes />);
    fireEvent.click(await screen.findByRole('button', { name: /^Save note/ }));
    fireEvent.click(button('My notes'));
    expect(await screen.findByText('Saved on this device')).toBeInTheDocument();
    expect(screen.getByText('The coat got braver')).toBeInTheDocument();
  });
});

describe('writing a Style Note', () => {
  it('goes from words alone to preview to review, with no song or photo', async () => {
    member(); save.mockResolvedValue({ id: 'n9' });
    render(<StylingNotes />);
    await waitFor(() => expect(workspace).toHaveBeenCalled());
    await openForm(); writeNote();
    fireEvent.change(screen.getByLabelText('Connect to this issue'), { target: { value: 'issue-01-radio' } });
    fireEvent.click(button('Preview note'));
    expect(await screen.findByText('This is exactly what would be public.')).toBeInTheDocument();
    expect(screen.getByText('Opera made it louder')).toBeInTheDocument();
    expect(save).not.toHaveBeenCalled();
    fireEvent.click(button('Submit for review'));
    expect(await screen.findByText('Your note is in review. It is not public yet.')).toBeInTheDocument();
    expect(save.mock.calls[0]![0]).toMatchObject({ data: { title: 'Opera made it louder', connection: 'issue-01-radio', displayName: 'Ama', songTitle: '', photoPaths: [], photoAlts: [] } });
    expect(upload).not.toHaveBeenCalled();
    expect(window.sessionStorage.getItem('ml-style-note-draft')).toBeNull();
    fireEvent.click(button('View my notes'));
    expect(button('My notes')).toHaveAttribute('aria-pressed', 'true');
  });

  it('changes its question with the angle and points at what is missing', async () => {
    render(<StylingNotes />); await openForm();
    fireEvent.click(screen.getByLabelText('Styling spin'));
    expect(screen.getByText('How would you wear it differently?')).toBeInTheDocument();
    fireEvent.click(button('Preview note'));
    expect(await screen.findByText('Give your note a title of at least 3 characters.')).toBeInTheDocument();
    expect(screen.getByLabelText('Note title')).toHaveAttribute('aria-invalid', 'true');
    await waitFor(() => expect(screen.getByLabelText('Note title')).toHaveFocus());
  });

  it('asks a visitor to sign in only when sending, and keeps the words', async () => {
    const { unmount } = render(<StylingNotes />); await openForm(); writeNote();
    fireEvent.click(button('Preview note'));
    type('Published under the name', 'Ama');
    fireEvent.click(button('Sign in to submit'));
    expect(await screen.findByText('Sign in to contribute')).toBeInTheDocument();
    expect(save).not.toHaveBeenCalled();
    unmount();
    render(<StylingNotes />); await openForm();
    expect(screen.getByLabelText('Note title')).toHaveValue('Opera made it louder');
    expect(screen.getByText(/Here are the words you hadn’t sent/)).toBeInTheDocument();
  });

  it('keeps words and photos when sending fails, clears up the upload, and can try again', async () => {
    member(); upload.mockResolvedValue({ error: null }); save.mockRejectedValueOnce(new Error('nope')).mockResolvedValue({ id: 'n9' });
    render(<StylingNotes />);
    await waitFor(() => expect(workspace).toHaveBeenCalled());
    await openForm(); writeNote();
    fireEvent.change(screen.getByLabelText('Choose photos'), { target: { files: [new File(['x'], 'a.png', { type: 'image/png' })] } });
    type('Caption for photo 1 (optional)', 'By the window');
    fireEvent.click(button('Preview note')); fireEvent.click(button('Submit for review'));
    expect(await screen.findByText(/could not be sent, so it isn’t in review/)).toBeInTheDocument();
    const path = upload.mock.calls[0]![0] as string;
    expect(path).toMatch(/^u1\/.+\.png$/);
    expect(removePhotos).toHaveBeenCalledWith([path]);
    fireEvent.click(button('Back to edit'));
    expect(screen.getByLabelText('Note title')).toHaveValue('Opera made it louder');
    expect(screen.getByLabelText('Caption for photo 1 (optional)')).toHaveValue('By the window');
    fireEvent.click(button('Preview note')); fireEvent.click(button('Submit for review'));
    expect(await screen.findByText('Your note is in review. It is not public yet.')).toBeInTheDocument();
    expect(save.mock.calls[1]![0]).toMatchObject({ data: { photoAlts: ['By the window'] } });
  });

  it('leaves out files that are not photos and says so', async () => {
    render(<StylingNotes />); await openForm();
    fireEvent.change(screen.getByLabelText('Choose photos'), { target: { files: [new File(['x'], 'a.pdf', { type: 'application/pdf' })] } });
    expect(await screen.findByText(/The others were left out/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Caption for photo/)).toBeNull();
  });
});

describe('my notes and review', () => {
  it('shows honest statuses, the editor’s request, and edits the same note', async () => {
    member([note({ id: 'a', title: 'Waiting', status: 'pending' }), note({ id: 'b', title: 'Out now' }), note({ id: 'c', title: 'Sent back', status: 'rejected', rejection_reason: 'Say which coat.' })]);
    save.mockResolvedValue({ id: 'c' });
    render(<StylingNotes />);
    fireEvent.click(button('My notes'));
    for (const word of ['In review', 'Published', 'Changes requested', 'Say which coat.']) expect(await screen.findByText(word)).toBeInTheDocument();
    fireEvent.click(button('Edit Sent back'));
    expect(await screen.findByText(/The editor asked: Say which coat\./)).toBeInTheDocument();
    fireEvent.click(button('Preview note')); fireEvent.click(button('Submit for review'));
    await waitFor(() => expect(save.mock.calls[0]![0]).toMatchObject({ data: { id: 'c', title: 'Sent back' } }));
  });

  it('keeps unpublished notes out of the page and the queue away from readers', async () => {
    member([note({ id: 'a', title: 'Waiting', status: 'pending' })]);
    render(<StylingNotes samples={SAMPLE_STYLE_NOTES} />);
    await screen.findByText('The first perspective could be yours.');
    expect(screen.queryByText('Waiting')).toBeNull();
    expect(screen.queryByRole('button', { name: /^Review/ })).toBeNull();
  });

  it('asks twice before deleting', async () => {
    member([note({ id: 'a', title: 'Waiting', status: 'pending' })]); del.mockResolvedValue({ ok: true });
    render(<StylingNotes />); fireEvent.click(button('My notes'));
    fireEvent.click(await screen.findByRole('button', { name: 'Delete Waiting' }));
    expect(del).not.toHaveBeenCalled();
    fireEvent.click(button('Delete Waiting for good'));
    await waitFor(() => expect(del).toHaveBeenCalledWith({ data: { id: 'a' } }));
  });

  it('lets an editor publish, or send back with a reason', async () => {
    member([], { canModerate: true, queue: [note({ id: 'q', title: 'In the queue', status: 'pending' })] }); review.mockResolvedValue({ ok: true });
    render(<StylingNotes />);
    fireEvent.click(await screen.findByRole('button', { name: 'Review (1)' }));
    fireEvent.click(button('Request changes'));
    expect(button('Send back')).toBeDisabled();
    type(/What should change/, 'Say which coat.');
    fireEvent.click(button('Send back'));
    await waitFor(() => expect(review).toHaveBeenCalledWith({ data: { id: 'q', decision: 'rejected', reason: 'Say which coat.' } }));
  });
});

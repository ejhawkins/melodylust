import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { searchArtists } from '@/lib/artists.functions';
import { useArtistSuggestions } from '@/lib/use-artist-suggestions';
import { FREQBLOG_ATTRIBUTION } from '@/lib/artist-provider';
import type { ArtistSuggestion, SelectedArtist } from '@/lib/artist-search';
import { ArtistSuggestionList } from './ArtistSuggestionList';
import { ArrowRight, Camera, Check, ExternalLink, LoaderCircle, Plus, Search, Shuffle, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { evidenceStrength, type Association } from '@/lib/melodylust-evidence';
import { searchTrackedEditorialEvidence } from '@/lib/melodylust.functions';
import { type EvidenceSearchResult } from '@/lib/style-search';
import type { ArtistStyleRecommendation } from '@/lib/artist-style';
import { foldName, moods, recommendSongs, spotifySearchUrl, type Mood, type Song } from '@/lib/song-recommendations';
import { trackStats, type TrackDetails } from '@/lib/freqblog';
import { lookupTrackDetails } from '@/lib/freqblog.functions';
import { lookupAlbumCover } from '@/lib/album-cover.functions';
import { styleLook } from '@/lib/style-look.functions';
import { ArtistSongs } from './ArtistSongs';
import { DeskLoading } from './editorial/DeskLoading';
import { ArtistDesk, DeskHead, ReadingList, SoundReference } from './editorial/StylustDesk';
import { LookResult } from './editorial/LookResult';
import { PhotoPanel } from './editorial/PhotoPanel';
import type { LookPiece } from '@/lib/look-photo';
import { SAMPLES, STARTER, STARTERS } from '@/lib/stylust-desk';
import { useSampleSearches } from '@/lib/use-sample-searches';
import { type StyleLookInput, type StyleNotes } from '@/lib/style-look';
import { type StyleProfile } from '@/lib/style-profile';
import { addWish } from '@/lib/wishlist';

function SongPicks({ music, designer, profile }: { music: { kind: string; name: string }; designer: string | null; profile: StyleProfile }) {
  const [mood, setMood] = useState<Mood | null>(null);
  const [saved, setSaved] = useState<string[]>([]);
  const picks = recommendSongs({ music, designer, mood, profile });
  if (!picks.length) return null;
  return <section className="stylus-songs" aria-label={`Song picks for ${designer ? `${designer} × ` : ''}${music.name}`}>
    <span className="stylus-eyebrow">Song picks</span>
    <div className="stylus-moods" role="group" aria-label="Pick a mood">{moods.map(option => <button type="button" key={option} aria-pressed={mood === option} onClick={() => setMood(mood === option ? null : option)}>{option}</button>)}</div>
    <ol>{picks.map(({ song, reasons }) => {
      const name = `${song.title} — ${song.artist}`;
      return <li key={song.title} className="stylus-song">
        <SongCover song={song} />
        <div className="min-w-0">
          <div className="stylus-song-head"><h4>{song.title}</h4><span>{song.artist} · <em>{song.album}</em> · {song.year}</span></div>
          <ul className="stylus-song-reasons">{reasons.map(reason => <li key={reason}>{reason}</li>)}</ul>
          <div className="stylus-song-actions">
            <Button variant="stylusTool" asChild><a href={spotifySearchUrl(song)} target="_blank" rel="noopener noreferrer">Spotify <ArrowRight aria-hidden="true" /></a></Button>
            <Button variant="stylusTool" aria-label={`Save ${name} to My Edit`} onClick={() => { addWish({ kind: 'song', name, detail: designer ? `${designer} × ${music.name}` : music.name, link: spotifySearchUrl(song), note: '', from: 'Song picks' }); setSaved(s => [...s, song.title]); }}>{saved.includes(song.title) ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />}{saved.includes(song.title) ? 'Saved' : 'My Edit'}</Button>
          </div>
        </div>
      </li>;
    })}</ol>
    <p className="stylus-evidence-note">Editor's picks, ranked by the search, the house's style, your quiz and mood. Not tracker evidence.</p>
  </section>;
}

/** The song's original album sleeve (MusicBrainz + Cover Art Archive) with FreqBlog's tempo and key.
 *  A plain sleeve shows while loading, when no cover is found, or if the image fails. */
function SongCover({ song }: { song: Song }) {
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [track, setTrack] = useState<TrackDetails | null>(null);
  useEffect(() => {
    setCoverUrl(null); setTrack(null);
    let current = true;
    const artist = song.artists[0] ?? song.artist;
    lookupAlbumCover({ data: { album: song.album, artist } }).then(response => { if (current) setCoverUrl(response.coverUrl); }).catch(() => {});
    lookupTrackDetails({ data: { track: song.title, artist } }).then(response => { if (current) setTrack(response.track); }).catch(() => {});
    return () => { current = false; };
  }, [song]);
  return <div className="stylus-song-cover">
    {coverUrl ? <img src={coverUrl} alt={`${song.album} album cover`} width={128} height={128} loading="lazy" onError={() => setCoverUrl(null)} /> : <span aria-hidden="true" />}
    {track && trackStats(track) && <small>{trackStats(track)}</small>}
  </div>;
}

/** Option D: the house and the artist set in the cover font — every look gets one. */
function LookCard({ designer, music }: { designer: string; music: string }) {
  return <div className="stylus-look-card" aria-hidden="true"><span>{designer}</span><span>×</span><span>{music}</span></div>;
}

/** Hybrid search, AI half: on request, OpenAI styles the look the evidence found. */
function LookStyleNotes({ look }: { look: StyleLookInput }) {
  const [notes, setNotes] = useState<StyleNotes | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState<string[]>([]);
  const from = `${look.designer} × ${look.music.name}`;
  if (!notes) return <div className="stylus-notes">
    <Button variant="stylusTool" disabled={busy} onClick={async () => {
      setBusy(true); setError('');
      try { const response = await styleLook({ data: look }); setNotes(response.notes); setError(response.error); }
      catch { setError('Style notes are unavailable right now. Please try again later.'); }
      finally { setBusy(false); }
    }}>{busy ? <LoaderCircle className="motion-safe:animate-spin" aria-hidden="true" /> : <Sparkles aria-hidden="true" />}{busy ? 'Styling the look…' : 'Style this look'}</Button>
    {error && <p role="alert" className="stylus-status">{error}</p>}
  </div>;
  return <section className="stylus-notes" aria-label={`Style notes for ${from}`}>
    <span className="stylus-eyebrow">Style notes</span>
    <h4>{notes.title}</h4>
    <p>{notes.direction}</p>
    <ol>{notes.pieces.map(piece => <li key={piece.name}>
      <span><strong>{piece.name}</strong> {piece.detail}</span>
      <Button variant="stylusTool" size="icon" aria-label={`Save ${piece.name} to My Edit`} title="Save to My Edit" onClick={() => { addWish({ kind: 'piece', name: piece.name, detail: piece.detail, link: '', note: '', from }); setSaved(s => [...s, piece.name]); }}>{saved.includes(piece.name) ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />}</Button>
    </li>)}</ol>
    <p className="stylus-notes-tip">{notes.note}</p>
    <p className="stylus-evidence-note">Written by AI from this look's source and your profile. Not tracker evidence.</p>
  </section>;
}

const publishedMonth = (date: string) => new Date(`${date.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en', { month: 'short', year: 'numeric', timeZone: 'UTC' });

const RELATIONSHIP_WORDS = { worn_by: 'worn by', styled_by: 'styled by', worked_with: 'worked with', co_occurs_with: 'named with' } as const;
/** Says how directly the articles connect this designer and this music, so a shared article never reads as a wardrobe fact. */
function strengthLabel(result: Association) {
  const strength = evidenceStrength(result);
  if (strength === 'verified') {
    const relationship = result.observations.find(observation => observation.relationship !== 'co_occurs_with')!.relationship;
    return `Verified in a quote: ${RELATIONSHIP_WORDS[relationship]} ${result.music.name}`;
  }
  return strength === 'quoted' ? `Named together in a quote; no wardrobe link stated` : `Contextual: appears in the same article, with no quote linking them`;
}

function AssociationResult({ result, profile }: { result: Association; profile: StyleProfile }) {
  const quotes = (id: string) => result.observations.filter(observation => observation.article_id === id);
  // Lead with the article that says the most about this pairing.
  const lead = [...result.sources].sort((a, b) => quotes(b.id).length - quotes(a.id).length)[0];
  return <article className="stylus-association">
    <div className="stylus-look">
      <LookCard designer={result.designer.name} music={result.music.name} />
      <div className="min-w-0">
        <div className="stylus-association-heading"><h3>{result.designer.name} × {result.music.name}</h3><span className="stylus-lift">{result.lift === null ? 'Insufficient evidence' : `${result.lift.toFixed(2)}× lift`}</span></div>
        <p className="stylus-look-credit">{strengthLabel(result)}</p>
        {lead?.summary && <p className="stylus-look-description">{lead.summary}</p>}
        {lead && <p className="stylus-look-credit">— {lead.publication}, {publishedMonth(lead.published_at)}</p>}
      </div>
    </div>
    <LookStyleNotes look={{
      designer: result.designer.name,
      music: { kind: result.music.kind, name: result.music.name },
      source: lead ? { title: lead.title, publication: lead.publication, summary: lead.summary.slice(0, 2000) } : null,
      songs: recommendSongs({ music: result.music, designer: result.designer.name, profile }).map(pick => `${pick.song.title} — ${pick.song.artist}`),
      profile,
    }} />
    <details className="stylus-evidence-details">
      <summary>See the evidence · {result.sources.length} {result.sources.length === 1 ? 'source' : 'sources'}</summary>
      <p>{result.song_specific ? 'Song-specific evidence.' : 'Artist, genre or scene evidence; not song-specific.'}</p>
      {result.corpusSize < 30 && <p className="stylus-evidence-note">Small sample: these results measure only the tracker.</p>}
      {result.sources.map(source => <div key={source.id} className="stylus-source">
        <a href={source.url} target="_blank" rel="noopener noreferrer">{source.title} <ExternalLink aria-hidden="true" /></a>
        <p>{source.publication} · {source.published_at}</p>
        {quotes(source.id).map(observation => <blockquote key={observation.id}>“{observation.quote}”</blockquote>)}
      </div>)}
      <Button variant="stylusTool" asChild><a href={`https://open.spotify.com/search/${encodeURIComponent(result.music.name)}`} target="_blank" rel="noopener noreferrer">Find on Spotify <ArrowRight aria-hidden="true" /></a></Button>
    </details>
    <SongPicks music={result.music} designer={result.designer.name} profile={profile} />
  </article>;
}

/** `starter` fills the desk until a search answers. */
export function MelodyLustEvidence({ profile, starter }: { profile: StyleProfile; starter?: ReactNode }) {
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<EvidenceSearchResult | null>(null);
  const [articles, setArticles] = useState<Awaited<ReturnType<typeof searchTrackedEditorialEvidence>>['articles']>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [look, setLook] = useState(0);
  const [recommendation, setRecommendation] = useState<ArtistStyleRecommendation | null>(null);
  const [stillReading, setStillReading] = useState(0);
  const [searchWarning, setSearchWarning] = useState('');
  const [panel, setPanel] = useState(false);
  const [seen, setSeen] = useState<{ pieces: LookPiece[]; example: boolean } | null>(null); // the look read from a photo
  const suggestionId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  useSampleSearches(inputRef, SAMPLES, !query && !busy && !result && !recommendation && !seen);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  const [chosenArtist, setChosenArtist] = useState<SelectedArtist | null>(null);
  const artistSearch = useServerFn(searchArtists);
  const suggestions = useArtistSuggestions(busy || chosenArtist ? '' : query, (value, signal) => artistSearch({ data: { query: value }, signal }));
  const currentSuggestions = 'query' in suggestions && suggestions.query === query.trim();
  const artistResults = currentSuggestions && suggestions.status === 'ready' ? suggestions.results : [];
  const expanded = suggestionsOpen && !busy && artistResults.length > 0;
  function clear() { setResult(null); setArticles([]); setError(''); setRecommendation(null); setSearchWarning(''); setStillReading(0); setSeen(null); }
  function chooseArtist(artist: ArtistSuggestion) {
    setChosenArtist({ id: artist.id, name: artist.name, source: artist.source });
    setQuery(artist.name); setSuggestionsOpen(false); setActiveSuggestion(-1);
    clear();
  }
  async function run(text: string, artist: SelectedArtist | null) {
    if (busy || !text.trim()) return;
    clear(); setLook(0); setBusy(true); setSuggestionsOpen(false);
    try {
      // The server answers within seconds even while new articles are read; this cap only guards a hung connection.
      const response = await searchTrackedEditorialEvidence({ data: { query: text.trim(), profile, ...(artist ? { artist } : {}) }, signal: AbortSignal.timeout(30_000) });
      if (response.error && !response.recommendation) throw new Error(response.error);
      setRecommendation(response.recommendation ?? null); setSearchWarning(response.warning ?? '');
      setResult(response.result); setArticles(response.articles); setStillReading(response.indexing?.pending ?? 0);
    } catch (failure) {
      setError(failure instanceof Error && failure.name === 'TimeoutError' ? 'The search took too long to answer. Please try again.' : failure instanceof Error ? failure.message : 'Evidence search is unavailable. Please try again.');
    } finally { setBusy(false); }
  }
  useEffect(() => { setActiveSuggestion(-1); }, [query]);
  useEffect(() => {
    if (activeSuggestion >= 0) document.getElementById(`${suggestionId}-option-${activeSuggestion}`)?.scrollIntoView?.({ block: 'nearest' });
  }, [activeSuggestion, suggestionId]);

  // One look per house (the tracker can spell a house two ways), strongest lift first.
  const looks = result?.associations.filter((association, index, all) => all.findIndex(other => foldName(other.designer.name) === foldName(association.designer.name)) === index) ?? [];
  const current = looks[look % Math.max(looks.length, 1)];
  // Who or what was searched. The stylist can work from a name alone, so a directory that is down doesn't leave the desk empty.
  const subject = recommendation ? { name: recommendation.artist.name, genres: recommendation.artist.genres, artist: true }
    : result?.intent.music_name ? { name: result.music?.name ?? result.intent.music_name, genres: result.intent.music_kind === 'genre' ? [result.intent.music_name] : [], artist: (result.music?.kind ?? result.intent.music_kind) === 'artist' } : null;
  const nothing = result && !result.music && !recommendation ? <section className="stylus-empty" role="status">
      <span className="stylus-eyebrow">No matching coverage</span>
      <h3>No fashion matches for {result.intent.music_name} yet.</h3>
      <p>This search uses articles in Melody Lust’s collection. We don’t have matching coverage for this {result.intent.music_kind} yet.</p>
      <p>Artist suggestions help you find a name; fashion results need supporting articles.</p>
      <Button type="button" variant="stylusTool" onClick={() => { inputRef.current?.focus(); inputRef.current?.select(); }}>Try another search <ArrowRight aria-hidden="true" /></Button>
    </section> : null;
  return <div className="stylus-evidence" aria-label="MelodyLust evidence search" aria-busy={busy}>
    <form className="stylus-search stylus-search-visible" role="search" aria-label="Music and fashion evidence" onSubmit={event => { event.preventDefault(); void run(query, chosenArtist); }}>
      <label htmlFor="stylus-query" className="sr-only">Artist, song or genre</label>
      <div className="stylus-input-row">
        <Search aria-hidden="true" />
        <input ref={inputRef} id="stylus-query" type="search" role="combobox" autoComplete="off" aria-autocomplete="list"
          aria-expanded={expanded} aria-controls={`${suggestionId}-list`} aria-describedby={`${suggestionId}-hint ${suggestionId}-status`}
          aria-activedescendant={expanded && activeSuggestion >= 0 && activeSuggestion < artistResults.length ? `${suggestionId}-option-${activeSuggestion}` : undefined}
          onFocus={() => setSuggestionsOpen(true)} onBlur={() => { setSuggestionsOpen(false); setActiveSuggestion(-1); }}
          onKeyDown={event => {
            if (event.key === 'Escape') { event.preventDefault(); setSuggestionsOpen(false); setActiveSuggestion(-1); }
            if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && artistResults.length) {
              event.preventDefault(); setSuggestionsOpen(true);
              setActiveSuggestion(previous => event.key === 'ArrowDown' ? (previous + 1) % artistResults.length : previous <= 0 ? artistResults.length - 1 : previous - 1);
            }
            if (event.key === 'Enter' && expanded && activeSuggestion >= 0 && artistResults[activeSuggestion]) { event.preventDefault(); chooseArtist(artistResults[activeSuggestion]); }
          }} placeholder="Search an artist, genre or song" value={query} onChange={event => { setQuery(event.target.value); setChosenArtist(null); setSuggestionsOpen(true); clear(); }} maxLength={500} required disabled={busy} enterKeyHint="search" />
        <Button variant="deskLink" size="none" type="button" className="sd-camera" aria-label="Search with a runway photo" aria-haspopup="dialog" disabled={busy} onClick={() => setPanel(true)}><Camera aria-hidden="true" /></Button>
        <Button variant="deskGo" size="icon" type="submit" className="h-12 w-12" aria-label="Search evidence" title="Search evidence" disabled={busy || !query.trim()}>{busy ? <LoaderCircle className="motion-safe:animate-spin" aria-hidden="true" /> : <ArrowRight aria-hidden="true" />}</Button>
      </div>
      <input type="hidden" name="artist_id" value={chosenArtist?.id ?? ''} />
      <input type="hidden" name="artist_name" value={chosenArtist?.name ?? ''} />
      <p id={`${suggestionId}-hint`} className="sr-only">Choose an artist for outfit ideas and supporting articles, or search a song or genre.</p>
      <div className="artist-search evidence-artist-options">
        <ArtistSuggestionList id={suggestionId} results={artistResults} expanded={expanded} active={activeSuggestion} onChoose={chooseArtist} />
        <div id={`${suggestionId}-status`} role="status" className="artist-search-status">
          {suggestionsOpen && currentSuggestions && !busy && <>
            {suggestions.status === 'loading' && 'Searching artists…'}
            {suggestions.status === 'offline' && 'You’re offline. Reconnect to see artist suggestions.'}
            {suggestions.status === 'error' && 'Artist suggestions are unavailable. You can still submit your search.'}
            {suggestions.status === 'rate_limited' && 'Too many artist searches — wait a moment.'}
            {suggestions.status === 'ready' && <>
              {artistResults.length === 0 && 'No artist suggestions. You can still search a name, song or genre.'}
              {(suggestions.provider === 'unavailable' || suggestions.database === 'unavailable' || suggestions.provider === 'not_configured') && <p>Artist suggestions may be incomplete because a directory is unavailable.</p>}
            </>}
          </>}
        </div>
        {expanded && artistResults.some(artist => artist.source === 'freqblog') && <p className="artist-credit">{FREQBLOG_ATTRIBUTION}</p>}
      </div>
    </form>
    <div className="sd-try"><div className="sd-chips" role="group" aria-label="Try a search">{STARTERS.map(name => <Button key={name} variant="deskChip" size="none" disabled={busy}
      aria-pressed={!seen && foldName(name) === foldName(result ? result.intent.music_name ?? query : query || STARTER.name)}
      onClick={() => { setQuery(name); setChosenArtist(null); void run(name, null); }}>{name}</Button>)}</div>
      <Button variant="deskLink" size="none" className="sd-photo-link" aria-haspopup="dialog" disabled={busy} onClick={() => setPanel(true)}><span>Search with a runway photo</span> <ArrowRight aria-hidden="true" /></Button></div>
    <PhotoPanel open={panel} onClose={() => setPanel(false)} onLook={(pieces, example) => { clear(); setQuery(''); setChosenArtist(null); setPanel(false); setSeen({ pieces, example }); }} />
    {busy && <DeskLoading name={query.trim()} step="starting" />}
    {error && <p role="alert" className="stylus-status">{error}</p>}
    {searchWarning && <p role="status" className="stylus-status">{searchWarning}</p>}
    {stillReading > 0 && <p role="status" className="stylus-status">Still reading {stillReading} newly added {stillReading === 1 ? 'article' : 'articles'}. Search again in a minute for the full results.</p>}
    {seen && <LookResult key={seen.pieces.map(p => p.name + p.detail).join('|')} {...seen} onAgain={() => setPanel(true)} />}
    {!result && !recommendation && !busy && !seen && starter}
    {(result || recommendation) && <div className="sd-results">
      {subject && <DeskHead name={subject.name} />}
      {subject && <ArtistDesk key={subject.name} subject={subject} looks={recommendation?.looks ?? []} articles={articles} profile={profile} nothing={nothing} />}
      {result && <div className="sd-record" aria-live="polite">
        {!subject && nothing}
        {result.missingDesigner && <p className="sd-note">No designer evidence for {result.intent.designer_name} in the tracker.</p>}
        {looks.length > 1 && <div className="stylus-restyle"><span>Look {look % looks.length + 1} of {looks.length}</span><Button variant="stylusTool" onClick={() => setLook(index => (index + 1) % looks.length)}><Shuffle aria-hidden="true" />Restyle</Button></div>}
        {current && <AssociationResult key={`${current.designer.id}:${current.music.id}`} result={current} profile={profile} />}
        {result.music && result.associations.length === 0 && <SongPicks music={result.music} designer={null} profile={profile} />}
        {result.associations.length > 0 && <p className="stylus-evidence-note">Lift measures overlap in the tracker, not taste or causation. Evidence is from the approved article collection.</p>}
      </div>}
      {/* A name the directory couldn't confirm is still worth looking up: a found article must name them to be listed. */}
      <ReadingList articles={articles} artist={recommendation?.artist.name ?? (result?.intent.music_kind === 'artist' ? result.intent.music_name : null)} />
      {result?.music && !result.missingDesigner && result.associations.length === 0 && articles.length > 0 && <p className="sd-note">These articles mention {result.music.name}. They don’t establish a designer connection.</p>}
      {(recommendation || result?.music) && <SoundReference name={recommendation?.artist.name ?? result?.music?.name ?? ''} artist={!!recommendation || result?.music?.kind === 'artist'} />}
      {/* Three songs for any artist, unless the editor's song picks above already cover them. */}
      {recommendation && !recommendSongs({ music: { kind: 'artist', name: recommendation.artist.name }, designer: null, profile }).length && <ArtistSongs key={`songs:${recommendation.artist.name}`} artist={recommendation.artist.name} />}
    </div>}
  </div>;
}

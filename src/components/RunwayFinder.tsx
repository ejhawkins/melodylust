import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, LoaderCircle, Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { SoundPhase } from "@/lib/playlist-flow";
import { ANY_SHOW, askLine, findShows, seasonLine, showHouses, showNames, showSeasons, showYears, type FoundShow, type ShowAsk, type ShowSong } from "@/lib/show-search";

type Step = "search" | "results" | "none" | "designers" | "show";
const count = (n: number) => `${n} ${n === 1 ? "show" : "shows"}`;

/** "Find a designer": name, season, year, then the shows on file and what played at each. Nothing here makes a sound until a
 *  song's own play button is pressed, and that works the room's one player. */
export function RunwayFinder({ songs, playing, phase, onPlay, onPause, onResume, onNote }: {
  songs: readonly ShowSong[];
  /** The Spotify link of the song in the player, or null when it's empty. */
  playing: string | null;
  phase: SoundPhase;
  onPlay: (link: string) => void;
  onPause: () => void;
  onResume: () => void;
  /** Opens a show's Runway Note, for the shows that have one. */
  onNote?: (show: FoundShow) => (() => void) | undefined;
}) {
  const id = useId();
  const [step, setStep] = useState<Step>("search");
  const [draft, setDraft] = useState(ANY_SHOW);
  const [asked, setAsked] = useState(ANY_SHOW);
  const [opened, setOpened] = useState<string | null>(null);
  /** Where the next step puts the reader: its heading, the name to edit, or the show they came back from. */
  const goTo = useRef<string | null>(null);
  const root = useRef<HTMLElement>(null);
  const lists = useMemo(() => ({ names: showNames(songs), seasons: showSeasons(songs), years: showYears(songs), houses: showHouses(songs) }), [songs]);
  const shows = useMemo(() => findShows(songs, asked), [songs, asked]);
  const show = shows.find(s => s.key === opened);

  // Each step replaces the last, so focus goes with it rather than dropping back to the top of the page.
  useEffect(() => {
    const at = goTo.current && document.getElementById(goTo.current);
    goTo.current = null;
    if (!at) return;
    root.current?.scrollIntoView({ block: "start" });
    at.focus({ preventScroll: at.tagName === "H3" });
    if (at instanceof HTMLInputElement) at.select();
  }, [step, opened, asked]);

  if (songs.length === 0) return null;

  const heading = `${id}-h`, name = `${id}-name`;
  const move = (next: Step, focus = heading) => { goTo.current = focus; setStep(next); };
  const find = (ask: ShowAsk) => { setDraft(ask); setAsked({ ...ask }); move(findShows(songs, ask).length ? "results" : "none"); };
  const submit = (e: FormEvent) => { e.preventDefault(); find(draft); };
  const edit = (part: Partial<ShowAsk>) => setDraft(d => ({ ...d, ...part }));
  const editName = () => { const field = document.getElementById(name); field?.focus(); if (field instanceof HTMLInputElement) field.select(); };

  // With no match: the name is on file and only the season or year rules it out, or the name isn't on file at all.
  const nameHeld = findShows(songs, { ...ANY_SHOW, name: asked.name }).length > 0;
  const changed = draft.name !== asked.name || draft.season !== asked.season || draft.year !== asked.year;
  const none = step === "none";

  const title = { search: "Find a designer.", results: "The archive.", none: "No matching shows.", designers: "All designers.", show: `${show?.house ?? ""}.` }[step];
  const news = step === "results" ? `${count(shows.length)} found.` : none ? "No matching shows." : "";

  return (
    <search ref={root} className="kf" aria-labelledby={heading}>
      <p className="kf-kicker">Runway archive</p>
      <h3 id={heading} className="kf-title" tabIndex={-1}>{title}</h3>
      <p className="sr-only" role="status">{news}</p>

      {(step === "search" || none) && <>
        <p className="kf-lede">{!none ? "Search by designer or fashion house." : nameHeld ? "Try another year or broaden your season." : "We have no songs on file for that name yet."}</p>
        <form className="kf-form" onSubmit={submit}>
          <div className="kf-field">
            <label htmlFor={name}>Designer / Fashion house</label>
            <input id={name} name="designer" type="search" list={`${id}-names`} value={draft.name} onChange={e => edit({ name: e.target.value })} aria-describedby={none ? undefined : `${id}-hint`}
              maxLength={60} autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} enterKeyHint="search" />
            <datalist id={`${id}-names`}>{lists.names.map(n => <option key={n} value={n} />)}</datalist>
            {!none && <p id={`${id}-hint`} className="kf-hint">Type a name, then choose filters.</p>}
          </div>
          <div className="kf-field">
            <label htmlFor={`${id}-season`}>Season</label>
            <select id={`${id}-season`} name="season" value={draft.season} onChange={e => edit({ season: e.target.value })}>
              <option value="">Any season</option>
              {lists.seasons.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="kf-field">
            <label htmlFor={`${id}-year`}>Year</label>
            <select id={`${id}-year`} name="year" value={draft.year} onChange={e => edit({ year: e.target.value })}>
              <option value="">Any year</option>
              {lists.years.map(y => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
          <div className="kf-acts">
            {!none || changed ? <Button type="submit" variant="listenSolid" size="fit" className="kf-go">Find shows <ArrowRight aria-hidden /></Button>
              : nameHeld ? <Button type="button" variant="listenSolid" size="fit" className="kf-go" onClick={() => find({ ...ANY_SHOW, name: asked.name })}>Clear season &amp; year</Button>
              : <Button type="button" variant="listenSolid" size="fit" className="kf-go" onClick={() => move("designers")}>Browse all designers</Button>}
            {none ? <Button type="button" variant="listenLink" size="none" onClick={editName}>Edit designer name</Button>
              : <Button type="button" variant="listenLink" size="none" onClick={() => move("designers")}>Browse all designers</Button>}
          </div>
        </form>
      </>}

      {step === "results" && <>
        <p className="kf-lede">{askLine(asked)}</p>
        <Button type="button" variant="listenLink" size="none" onClick={() => move("search", name)}>Edit search</Button>
        <p className="kf-count">{count(shows.length)}.</p>
        <ul className="kf-rows">
          {shows.map((s, i) => (
            <li key={s.key} className="kf-show">
              <h4 className="kf-house">{s.house}</h4>
              <p className="kf-season">{seasonLine(s)}</p>
              <Button type="button" id={`${id}-show-${i}`} variant="listenLink" size="none" aria-label={`View show: ${s.house} ${seasonLine(s)}`} onClick={() => { setOpened(s.key); move("show"); }}>View show <ArrowRight aria-hidden /></Button>
            </li>
          ))}
        </ul>
      </>}

      {step === "designers" && <>
        <Button type="button" variant="listenLink" size="none" onClick={() => move("search")}><ArrowLeft aria-hidden /> Back to search</Button>
        <ul className="kf-rows">
          {lists.houses.map(h => (
            <li key={h.house}><Button type="button" variant="listenRow" size="fit" className="kf-pick" onClick={() => find({ ...ANY_SHOW, name: h.house })}><span className="kf-house">{h.house}</span><span className="kf-season">{count(h.shows)}</span></Button></li>
          ))}
        </ul>
      </>}

      {step === "show" && show && <>
        <p className="kf-lede">{seasonLine(show)}{show.designers.length > 0 && <span className="kf-by">Designed by {show.designers.join(" & ")}</span>}</p>
        <Button type="button" variant="listenLink" size="none" onClick={() => move("results", `${id}-show-${shows.indexOf(show)}`)}><ArrowLeft aria-hidden /> Back to results</Button>
        <ul className="kf-rows" aria-label="What played">
          {show.songs.map(song => {
            const state = song.link === playing ? phase : "idle", on = state === "playing", waiting = state === "starting";
            const Icon = on ? Pause : waiting ? LoaderCircle : Play;
            return (
              <li key={song.link}>
                <Button type="button" variant="listenRow" size="fit" className="kf-song" data-live={on} aria-disabled={waiting || undefined}
                  aria-label={`${on ? "Pause" : state === "paused" ? "Resume" : waiting ? "Starting" : "Play"} ${song.title} by ${song.artist}`}
                  onClick={() => { if (on) onPause(); else if (state === "paused") onResume(); else if (!waiting) onPlay(song.link); }}>
                  <Icon aria-hidden className={waiting ? "kp-wait" : undefined} />
                  <span className="kf-song-text"><b>{song.title}</b><span>{song.artist}{(on || state === "paused") && <em> · {on ? "Playing" : "Paused"}</em>}</span></span>
                </Button>
              </li>
            );
          })}
        </ul>
        {onNote?.(show) && <Button type="button" variant="listenLink" size="none" onClick={onNote(show)}>Read the Runway Note <ArrowRight aria-hidden /></Button>}
      </>}

      <p className="kf-foot">{step === "results" ? "Opening a show does not start playback." : "No music starts automatically."}</p>
    </search>
  );
}

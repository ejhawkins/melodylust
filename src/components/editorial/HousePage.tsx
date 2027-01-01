// A fashion house's own page: its songs to play and keep, the shows and films they were heard at, and the research behind
// it. Everything it says comes from src/lib/houses.ts; sound goes through the page's one player and never starts by itself.
import { useEffect, useId, useMemo, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import * as Tabs from "@radix-ui/react-tabs";
import { ArrowUpRight, Bookmark, BookmarkCheck, Pause, Play, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PlayerDock, usePlayer, Waveform } from "./EditorialPlayer";
import { smallCover } from "@/lib/editorial-home";
import { ALL_SONGS, decadesOf, heardAt, houseQueue, songCover, songLink, SORTS, viewSongs, withDecade, yearsOf, type House, type HouseEntry, type HouseSong, type Sort } from "@/lib/houses";
import { isLiked, toggleLike, useLikes } from "@/lib/likes";
import { sameSong, type NewTrack } from "@/lib/studio";
import { songOf, useWantList } from "@/lib/want-songs";
import { addWish } from "@/lib/wishlist";
import logoImage from "@/assets/melody-lust-logo.png";

type Sound = "off" | "playing" | "paused";
/** The page's songs as its rows and buttons see them: what is playing, what is kept, and the two things a row can do. */
type Desk = { sound: (song: HouseSong) => Sound; play: (song: HouseSong, list: readonly HouseSong[]) => void; isSaved: (song: HouseSong) => boolean; save: (song: HouseSong) => void };

const asTrack = (song: HouseSong): NewTrack => ({ title: song.title, artist: song.artist, ...(song.spotify ? { spotify: song.spotify } : {}) });

export function HousePage({ house, onSearch, searchOpen }: { house: House; onSearch: () => void; searchOpen: boolean }) {
  const player = usePlayer();
  const wants = useWantList();
  const likes = useLikes();
  const [said, setSaid] = useState("");
  const [tapped, setTapped] = useState(false);
  const photo = useLocalPhoto(house.id);
  const kept = isLiked(likes, "house", house.id);
  const started = player.playing || player.positionMs > 0;
  const live = player.track.house === house.name && player.playing;

  const keptSongs = useMemo(() => wants.flatMap(item => { const song = item.song ?? songOf(item); return song ? [song] : []; }), [wants]);
  const desk: Desk = {
    sound: song => !song.spotify || !started || player.track.link !== songLink(song) ? "off" : player.playing ? "playing" : "paused",
    play: (song, list) => {
      if (desk.sound(song) !== "off") { player.toggle(); return; }
      const queue = houseQueue(house, list);
      player.playList(queue, queue.findIndex(t => t.link === songLink(song)));
    },
    isSaved: song => keptSongs.some(s => sameSong(s, asTrack(song))),
    save: song => {
      const art = songCover(song);
      const added = addWish({ kind: "song", name: song.title, detail: song.artist, link: songLink(song), note: "", from: `${house.name} · ${heardAt(song)}`, ...(art ? { image: art } : {}) });
      setSaid(added ? `${song.title} is on your Want List` : `${song.title} couldn’t be saved on this device`);
    },
  };
  const mix = () => { if (player.track.house === house.name && started) player.toggle(); else player.playList(houseQueue(house), 0); };
  const keep = () => setSaid(toggleLike("house", house.id, { title: house.name, sub: house.labels.entries }) ? `${house.name} is saved to your library` : `${house.name} is out of your library`);

  return <>
    <main className="eh hs">
      <header className="hs-bar"><div className="eh-act hs-bar-in">
        <Link to="/home" className="hs-logo" aria-label="Melodylust, home">MELODYLUST</Link>
        <Button variant="edRail" size="cta" className="hs-search" aria-label="Search fashion and music" aria-haspopup="dialog" aria-expanded={searchOpen} onClick={onSearch}><Search aria-hidden /><span>Search</span></Button>
        <Button asChild variant="edRail" size="cta" className="hs-want"><a href="/home#wishlist" aria-label={`Want List, ${wants.length} saved`}><span>Want List</span><Bookmark aria-hidden /></a></Button>
      </div></header>

      <section className="eh-act hs-hero" aria-labelledby="hs-name">
        <SpinArt title={house.report.title} playing={live} photo={photo} />
        <div className="hs-intro">
          <p className="eh-kicker">{house.kicker}</p>
          <h1 id="hs-name" className="hs-name">{house.name}</h1>
          <p className="hs-deck">{house.deck}</p>
          <div className="hs-acts">
            <Button variant="edInk" size="field" onClick={mix}>{live ? <Pause aria-hidden className="fill-current" /> : <Play aria-hidden className="fill-current" />}{live ? "Pause house mix" : "Listen to house mix"}</Button>
            <Button variant="edLine" size="field" className="hs-keep" aria-pressed={kept} onClick={keep}>{kept ? <BookmarkCheck aria-hidden /> : <Bookmark aria-hidden />}{kept ? "House saved" : "Save house"}</Button>
          </div>
        </div>
      </section>

      <Tabs.Root defaultValue="songs" className="eh-act hs-tabs">
        <Tabs.List className="hs-tablist" aria-label={`${house.name} archive`} data-tapped={tapped} onPointerDown={() => setTapped(true)} onKeyDown={() => setTapped(false)} onKeyUp={() => setTapped(false)}>
          <Tabs.Trigger value="songs" className="hs-tab">Soundtracks</Tabs.Trigger>
          <Tabs.Trigger value="entries" className="hs-tab">{house.labels.entries}</Tabs.Trigger>
          <Tabs.Trigger value="research" className="hs-tab">Research</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="songs" className="hs-panel"><Soundtracks house={house} desk={desk} /></Tabs.Content>
        <Tabs.Content value="entries" className="hs-panel"><Entries house={house} desk={desk} /></Tabs.Content>
        <Tabs.Content value="research" className="hs-panel"><Research house={house} /></Tabs.Content>
      </Tabs.Root>
      <p className="sr-only" role="status">{said}</p>

      <footer className="eh-footer">
        <a href="/home" aria-label="Melodylust, home"><img src={logoImage} alt="" width={448} height={209} className="eh-footer-mark" /></a>
        <span className="eh-caption">Melodylust is independent of {house.name} and every house named here.</span>
        <span className="eh-caption">© 2026 Melodylust</span>
      </footer>
    </main>
    <PlayerDock />
  </>;
}

/** A photo for looking at the page on this computer only: public/local/house-photos.json, which git ignores, names one per
 *  house id. Nothing but the development server asks for it, so a published page always has the drawing. */
type LocalPhoto = { src: string; position?: string };
function useLocalPhoto(id: string): LocalPhoto | null {
  const [photo, setPhoto] = useState<LocalPhoto | null>(null);
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    let here = true;
    fetch("/local/house-photos.json").then(r => r.json()).then((photos: Record<string, LocalPhoto>) => { if (here) setPhoto(photos[id] ?? null); }).catch(() => { /* no photos on this computer */ });
    return () => { here = false; };
  }, [id]);
  return photo;
}

/** The hero: the report's washing machine, its drum a record with a pair of jeans going round. It turns only while the
 *  house's music plays, and only then does the label light up. */
function SpinArt({ title, playing, photo: wanted }: { title: string; playing: boolean; photo: LocalPhoto | null }) {
  const [first, ...rest] = title.split(" ");
  const [broken, setBroken] = useState(false);
  const photo = broken ? null : wanted, onPhotoError = () => setBroken(true);
  if (photo) return <div className="hs-art"><img className="hs-photo" src={photo.src} style={{ objectPosition: photo.position }} alt="" onError={onPhotoError} /></div>;
  return <div className="hs-art" data-playing={playing} role="img" aria-label={`${title}: a record turning in a washing machine, a pair of jeans curled around its label`}>
    <svg className="hs-drum" viewBox="0 0 400 400" aria-hidden="true">
      <circle cx="200" cy="200" r="198" className="hs-door" /><circle cx="200" cy="200" r="176" className="hs-vinyl" />
      <g className="hs-turn" fill="none">
        <g className="hs-groove">{[168, 161, 154, 147, 128, 121, 110, 101, 92, 70, 63].map(r => <circle key={r} cx="200" cy="200" r={r} />)}</g>
        <g className="hs-denim">
          <circle cx="200" cy="200" r="133" strokeWidth="33" pathLength="360" strokeDasharray="172 188" strokeDashoffset="-46" />
          <circle cx="200" cy="200" r="95" strokeWidth="33" pathLength="360" strokeDasharray="196 164" strokeDashoffset="-46" />
          <circle cx="200" cy="200" r="114" strokeWidth="71" pathLength="360" strokeDasharray="44 316" strokeDashoffset="-6" />
        </g>
        <circle cx="200" cy="200" r="114" className="hs-band" strokeWidth="71" pathLength="360" strokeDasharray="7 353" />
        <g className="hs-cuff" strokeWidth="33"><circle cx="200" cy="200" r="133" pathLength="360" strokeDasharray="7 353" strokeDashoffset="-211" /><circle cx="200" cy="200" r="95" pathLength="360" strokeDasharray="9 351" strokeDashoffset="-233" /></g>
        <circle cx="200" cy="200" r="52" className="hs-label" /><path d="M200 156v20M200 224v20" className="hs-tick" /><circle cx="200" cy="200" r="6" className="hs-pin" />
      </g>
      <path d="M77 88A166 166 0 0 1 174 36" className="hs-shine" />
    </svg>
    <p className="hs-art-title" aria-hidden="true"><span>{first}</span><span>{rest.join(" ")}</span></p>
  </div>;
}

function Soundtracks({ house, desk }: { house: House; desk: Desk }) {
  const [view, setView] = useState(ALL_SONGS);
  const songs = useMemo(() => viewSongs(house.songs, view), [house, view]);
  const picks = house.picks.ids.map(id => house.songs.find(s => s.id === id)!);
  const pick = (value: string) => value === "" ? null : Number(value);
  return <>
    <section aria-labelledby="hs-picks">
      <h2 id="hs-picks" className="hs-title">Editorial picks</h2>
      <p className="hs-note">{house.picks.note}</p>
      <ol className="hs-picks">{picks.map((song, i) => <li key={song.id} data-sound={desk.sound(song)}>
        <span className="hs-no" aria-hidden="true">{i + 1}</span><Cover song={song} size={64} />
        <p className="hs-song"><b>{song.title}</b><span>{song.artist}</span></p>
        <p className="hs-where">{heardAt(song)}</p>
        <Actions song={song} list={picks} desk={desk} />
      </li>)}</ol>
    </section>

    <section aria-labelledby="hs-all">
      <h2 id="hs-all" className="hs-title">All songs</h2>
      <div className="hs-filters">
        <Choice label="Decade" value={String(view.decade ?? "")} onChange={v => setView(was => withDecade(was, pick(v)))}>
          <option value="">All decades</option>{decadesOf(house.songs).map(d => <option key={d} value={d}>{d}s</option>)}
        </Choice>
        <Choice label="Year" value={String(view.year ?? "")} onChange={v => setView(was => ({ ...was, year: pick(v) }))}>
          <option value="">All years</option>{yearsOf(house.songs, view.decade).map(y => <option key={y} value={y}>{y}</option>)}
        </Choice>
        <Choice label="Sort" value={view.sort} onChange={v => setView(was => ({ ...was, sort: v as Sort }))}>
          {Object.entries(SORTS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </Choice>
        <p className="hs-count" role="status">{songs.length === 1 ? "1 song" : `${songs.length} songs`}</p>
      </div>
      {/* On phones the table is laid out as rows, which makes some browsers forget it is a table; the roles keep it one. */}
      <div className="hs-table-box"><table className="hs-table" role="table" aria-labelledby="hs-all">
        <thead role="rowgroup"><tr role="row">{["Song", "Artist", house.labels.where, "Actions"].map(h => <th key={h} role="columnheader" scope="col">{h}</th>)}</tr></thead>
        <tbody role="rowgroup">{songs.map(song => <tr key={song.id} role="row" data-sound={desk.sound(song)}>
          <th role="rowheader" scope="row"><span className="hs-cell"><Cover song={song} size={44} /><span>{song.title}</span>{desk.sound(song) === "playing" && <Waveform playing />}</span></th>
          <td role="cell" className="hs-artist">{song.artist}</td>
          <td role="cell" className="hs-met">{heardAt(song)}{song.note && <small>{song.note}</small>}</td>
          <td role="cell" className="hs-do"><Actions song={song} list={songs} desk={desk} /></td>
        </tr>)}</tbody>
      </table></div>
    </section>
  </>;
}

function Cover({ song, size }: { song: HouseSong; size: number }) {
  const art = smallCover(songCover(song));
  return art ? <img className="hs-cover" src={art} alt="" width={size} height={size} loading="lazy" /> : <span className="hs-cover hs-cover-none" style={{ width: size, height: size }} aria-hidden="true" />;
}

function PlayButton({ song, list, desk }: { song: HouseSong; list: readonly HouseSong[]; desk: Desk }) {
  const playing = desk.sound(song) === "playing";
  return <Button variant="edRail" size="round" className="hs-play" aria-label={`${playing ? "Pause" : "Play"} ${song.title} by ${song.artist}`} onClick={() => desk.play(song, list)}>{playing ? <Pause aria-hidden /> : <Play aria-hidden />}</Button>;
}

function Actions({ song, list, desk }: { song: HouseSong; list: readonly HouseSong[]; desk: Desk }) {
  return <span className="hs-actions">
    {song.spotify ? <PlayButton song={song} list={list} desk={desk} /> : <span className="hs-mute">Can’t play</span>}
    {desk.isSaved(song)
      ? <a className="hs-saved" href="/home#wishlist" aria-label={`${song.title} is saved. Open the Want List`}><BookmarkCheck aria-hidden /><span>Saved</span></a>
      : <Button variant="edRail" size="round" aria-label={`Add ${song.title} to the Want List`} title="Add to the Want List" onClick={() => desk.save(song)}><Plus aria-hidden /></Button>}
  </span>;
}

function Choice({ label, value, onChange, children }: { label: string; value: string; onChange: (value: string) => void; children: ReactNode }) {
  const id = useId();
  return <p className="hs-choice"><label htmlFor={id}>{label}:</label><select id={id} name={label.toLowerCase()} value={value} onChange={e => onChange(e.target.value)}>{children}</select></p>;
}

function Entries({ house, desk }: { house: House; desk: Desk }) {
  const songOfEntry = (entry: HouseEntry) => house.songs.find(s => s.id === entry.song);
  return <>{house.entries.map((group, g) => {
    const heard = group.list.flatMap(e => songOfEntry(e) ?? []);
    return <section key={group.title} aria-labelledby={`hs-group-${g}`}>
      <h2 id={`hs-group-${g}`} className="hs-title">{group.title}</h2>
      <ul className="hs-entries">{group.list.map(entry => {
        const song = songOfEntry(entry);
        return <li key={entry.id}>
          <p className="hs-when">{entry.when}</p>
          <div className="hs-what"><h3>{entry.title}</h3><p>{entry.text}</p>
            {entry.credit && <p className="hs-credit"><b>{entry.credit.role} {entry.credit.name}</b><span>{entry.credit.note}.</span></p>}
            <p className="hs-links">{entry.links.map(link => <Source key={link.url} {...link} about={entry.title} />)}</p>
          </div>
          {song ? <div className="hs-heard" data-sound={desk.sound(song)}><PlayButton song={song} list={heard} desk={desk} /><p className="hs-song"><b>{song.title}</b><span>{song.artist}</span></p></div>
            : entry.music && <p className="hs-heard hs-heard-none"><span>Music: {entry.music}</span></p>}
        </li>;
      })}</ul>
    </section>;
  })}</>;
}

const Source = ({ label, url, about }: { label: string; url: string; about?: string }) =>
  <a className="hs-source" href={url} target="_blank" rel="noopener noreferrer">{label}{about && <span className="sr-only">: {about}</span>}<ArrowUpRight aria-hidden /></a>;

function Research({ house: { report, story } }: { house: House }) {
  return <div className="hs-research">
    <article>
      <p className="eh-kicker">Runway Sound Report, {report.date}</p>
      <h2 className="hs-title">{story.title}</h2>
      {story.paragraphs.map(p => <p key={p} className="hs-body">{p}</p>)}
      <dl className="hs-facts">{story.facts.map(f => <div key={f.title}><dt>{f.title}</dt><dd>{f.text}</dd></div>)}</dl>
    </article>
    <div>
      <section aria-labelledby="hs-reads"><h2 id="hs-reads" className="hs-title">Good reads</h2>
        <ul className="hs-reads">{story.reads.map(r => <li key={r.url}><Source label={r.label} url={r.url} /><p>{r.text}</p></li>)}</ul></section>
      <section aria-labelledby="hs-sources"><h2 id="hs-sources" className="hs-title">Sources</h2>
        <ul className="hs-sources">{story.sources.map(s => <li key={s.label}><Source {...s} /></li>)}</ul></section>
    </div>
  </div>;
}

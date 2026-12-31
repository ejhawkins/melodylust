// My Songs, the Studio in the Listening Room and on the Editorial Home: the reader's saved songs and their playlists. Saving, organising and playing are three
// separate presses. The sheets it opens are in StudioAddSong and StudioPlaylistSheet; the rules are in lib/studio.
import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { ArrowLeft, ArrowUpRight, Disc3, Download, Link2, Loader2, MoreHorizontal, Pause, Play, Plus } from "lucide-react";
import logo from "@/assets/melody-lust-logo.png";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AddSongSheet } from "@/components/StudioAddSong";
import { listNames, PlaylistSheet, RemoveSheet } from "@/components/StudioPlaylistSheet";
import { NoticeLine, RecordMotif, SavedMark, SongArt, type Notice } from "@/components/StudioParts";
import { PlaylistCover } from "@/components/PlaylistCover";
import {
  addCovers, canKeep, createStudioPlaylist, deleteStudioPlaylist, playable, playlistsWith, removeSaved, saveSong, setInPlaylist,
  setInPlaylists, studioMix, useStudio, type StudioPlaylist, type StudioTrack,
} from "@/lib/studio";
import type { MixSong } from "@/lib/listening-room";
import { getSongCovers, MAX_COVERS } from "@/lib/song-cover.functions";
import { useWishlist, type WishItem } from "@/lib/wishlist";
import { AI_PLAYLIST_LENGTHS, localPlaylist, type AIPlaylist } from "@/lib/ai-playlist";
import { generateAIPlaylist } from "@/lib/ai-playlist.functions";
import { FIT_ITEMS, fitWishName } from "@/lib/fit-compass";
import { stories } from "@/data/home";

const songCount = (n: number) => (n === 1 ? "1 song" : `${n} songs`);
const KEEPING: Notice = { tone: "problem", text: "Couldn’t save that. This browser isn’t keeping anything right now." };

/** Covers for songs that were typed in or listed by name, looked up once each. */
function useMissingCovers(tracks: readonly StudioTrack[]) {
  const asked = useRef(new Set<string>());
  useEffect(() => {
    const bare = tracks.filter(t => !t.art && !t.spotify && !t.apple && !asked.current.has(t.id)).slice(0, MAX_COVERS);
    if (!bare.length) return;
    for (const t of bare) asked.current.add(t.id);
    getSongCovers({ data: { songs: bare.map(({ title, artist }) => ({ title, artist })) } })
      .then(covers => addCovers(new Map(covers.flatMap((c, i) => (c ? [[bare[i]!.id, c] as const] : [])))), () => { /* the plain record stays */ });
  }, [tracks]);
}

type Sheet = { kind: "playlist" | "remove"; track: StudioTrack; from: HTMLElement | null };

type Props = {
  /** Hands a queue to the page's own player, the only thing here that plays a song. */
  onPlay: (queue: MixSong[], index: number) => void;
  /** The caption of the player's song, when it is one of these. */
  nowPlaying?: string | undefined;
  /** What the player reports. The Listening Room's is a plain Spotify embed that reports nothing, so its rows only say the song is in it. */
  playerSays?: "playing" | "paused" | "loaded" | undefined;
  /** Pauses or resumes the player's song, where the player allows it. */
  onToggle?: (() => void) | undefined;
  /** A preview is opening, so the page can hush its own player first. */
  onPreview?: (() => void) | undefined;
  /** Takes a song out, for a page that keeps it somewhere else as well. */
  onRemove?: typeof removeSaved | undefined;
};
const SAYS = { playing: "Playing", paused: "Paused", loaded: "In the player" } as const;

export function ListenStudio({ onPlay, nowPlaying, playerSays = "loaded", onToggle, onPreview, onRemove = removeSaved }: Props) {
  const studio = useStudio();
  const [view, setView] = useState<"saved" | "playlists">("saved");
  const [openList, setOpenList] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [adding, setAdding] = useState<HTMLElement | null | false>(false);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [sharing, setSharing] = useState<StudioTrack | null>(null);
  const [landing, setLanding] = useState<string | null>(null);
  const [keeps, setKeeps] = useState(true);
  useEffect(() => setKeeps(canKeep()), []);

  const byId = useMemo(() => new Map(studio.tracks.map(t => [t.id, t])), [studio.tracks]);
  const saved = useMemo(() => [...studio.saved].reverse().flatMap(x => byId.get(x.id) ?? []), [studio.saved, byId]);
  const isSaved = useMemo(() => new Set(studio.saved.map(x => x.id)), [studio.saved]);
  const list = studio.playlists.find(p => p.id === openList);
  const listTracks = useMemo(() => (list?.trackIds ?? []).flatMap(i => byId.get(i) ?? []), [list, byId]);
  useMissingCovers(list ? listTracks : saved);

  const show = (next: "saved" | "playlists", id: string | null = null) => { setView(next); setOpenList(id); };
  const pick = (next: "saved" | "playlists") => { show(next); setNotice(null); };
  const more = (id: string) => document.querySelector<HTMLElement>(`[data-more="${id}"]`);
  // A menu gives focus back to its button; when the row went with it, Add a song takes it.
  const settle = () => window.setTimeout(() => { if (document.activeElement === document.body) document.querySelector<HTMLElement>("[data-add-song]")?.focus({ preventScroll: true }); }, 60);
  const inBar = (t: StudioTrack) => Boolean(nowPlaying && studioMix(t)?.caption === nowPlaying);
  const play = (t: StudioTrack, from: readonly StudioTrack[]) => {
    const queue = from.filter(playable);
    onPlay(queue.flatMap(x => studioMix(x) ?? []), Math.max(0, queue.findIndex(x => x.id === t.id)));
  };
  const undo = (label: string, back: () => boolean): NonNullable<Notice["actions"]>[number] => ({ label: "Undo", onClick: () => setNotice(back() ? { tone: "note", text: label } : KEEPING) });

  const removed = (t: StudioTrack, back: () => boolean, alsoLists = false) => { setNotice({ tone: "note", text: `Removed “${t.title}” from your songs${alsoLists ? " and your playlists" : ""}`, actions: [undo(`“${t.title}” is back in your songs`, back)] }); settle(); };
  const askRemove = (t: StudioTrack) => {
    if (playlistsWith(studio, t.id).length) { setSheet({ kind: "remove", track: t, from: more(t.id) }); return; }
    const back = onRemove(t.id);
    if (back) removed(t, back); else setNotice(KEEPING);
  };
  const saveRow = (t: StudioTrack) => {
    if (saveSong(t).status === "failed") { setNotice({ ...KEEPING, actions: [{ label: "Try again", onClick: () => saveRow(t) }] }); return; }
    setNotice({ tone: "done", text: "Saved to your songs", actions: [{ label: "Undo", onClick: () => { const back = onRemove(t.id); if (back) removed(t, back); } }] });
  };
  const takeOut = (t: StudioTrack, from: StudioPlaylist) => {
    const at = from.trackIds;
    if (!setInPlaylist(from.id, t.id, false)) { setNotice(KEEPING); return; }
    setNotice({ tone: "note", text: `Took “${t.title}” out of ${from.name}${isSaved.has(t.id) ? ". It’s still in your songs" : ""}`, actions: [undo(`“${t.title}” is back in ${from.name}`, () => setInPlaylist(from.id, t.id, true, at.indexOf(t.id)))] });
    settle();
  };

  const row = (t: StudioTrack, from: readonly StudioTrack[], inside?: StudioPlaylist): ReactNode => {
    const here = inBar(t), kept = isSaved.has(t.id);
    return (
      <li key={t.id} className="ms-row" data-song={t.id} data-land={landing === t.id || undefined} tabIndex={-1} onBlur={() => setLanding(l => (l === t.id ? null : l))}>
        <SongArt song={t} />
        <div className="ms-row-text">
          <p className="ms-title">{t.title}</p>
          <p className="ms-meta">{t.artist}{t.album && <> · {t.album}</>}</p>
          <p className="ms-state">{kept ? <SavedMark /> : <Button variant="msText" size="none" aria-label={`Save ${t.title} to your songs`} onClick={() => saveRow(t)}>Save song</Button>}{here && <span className="ms-here" data-live={playerSays === "playing" || undefined}>{SAYS[playerSays]}</span>}</p>
        </div>
        <div className="ms-row-acts">
          {here && onToggle
            ? <Button variant="msIcon" size="round" data-here={playerSays === "playing" || undefined} aria-label={playerSays === "playing" ? `Pause ${t.title}` : `Play ${t.title} by ${t.artist}`} onClick={onToggle}>{playerSays === "playing" ? <Pause className="fill-current" /> : <Play className="fill-current" />}</Button>
          : playable(t)
            ? <Button variant="msIcon" size="round" data-here={here || undefined} aria-disabled={here || undefined} aria-label={here ? `${t.title} is in the player` : `Play ${t.title} by ${t.artist}`} onClick={() => { if (!here) play(t, from); }}>{here ? <Disc3 /> : <Play className="fill-current" />}</Button>
            : t.apple
              ? <Button asChild variant="msIcon" size="round"><a href={t.apple} target="_blank" rel="noopener noreferrer" aria-label={`Hear ${t.title} on Apple Music`} title="Hear it on Apple Music"><ArrowUpRight /></a></Button>
              : <span className="ms-none">No preview</span>}
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button variant="msIcon" size="round" data-more={t.id} aria-label={`More for ${t.title}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="ms ms-menu">
              <DropdownMenuItem onSelect={() => setSheet({ kind: "playlist", track: t, from: more(t.id) })}>Add to playlist</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setSharing(t)}>Share</DropdownMenuItem>
              {inside && <DropdownMenuItem onSelect={() => takeOut(t, inside)}>Take out of this playlist</DropdownMenuItem>}
              {kept && <DropdownMenuItem onSelect={() => askRemove(t)}>Remove from saved songs</DropdownMenuItem>}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </li>
    );
  };

  return (
    <section className="ls-section ls-studio ms" aria-labelledby="ls-studio-h">
      <header className="ms-head">
        <h2 id="ls-studio-h">My Songs</h2>
        <p>Save first. Organise later. Play when you choose.</p>
      </header>
      <div className="ms-tabs" role="group" aria-label="My Songs">
        {([["saved", "Saved songs", saved.length], ["playlists", "Playlists", studio.playlists.length]] as const).map(([id, label, n]) =>
          <Button key={id} variant="msTab" size="cta" aria-pressed={view === id} onClick={() => pick(id)}>{label}{n > 0 && <small>{n}</small>}</Button>)}
      </div>
      {!keeps && <p className="ms-problem ms-warn">This browser isn’t keeping anything for this page, so songs you save would be lost. Private browsing often does this.</p>}
      <NoticeLine notice={adding === false ? notice : null} onClose={() => setNotice(null)} />

      {view === "saved" && (saved.length
        ? <><h3 className="ms-sr">Saved songs</h3><ul className="ms-rows">{saved.map(t => row(t, saved))}</ul></>
        : <div className="ms-empty">
            <RecordMotif />
            <h3>Your favourites<br />start here</h3>
            <p>Find a song or paste a Spotify track link.</p>
            <Button variant="msLine" size="field" onClick={e => setAdding(e.currentTarget)}>Add your first song</Button>
          </div>)}

      {view === "playlists" && !list && <Playlists studio={studio} byId={byId} onOpen={id => { setNotice(null); setOpenList(id); }} onNotice={setNotice} />}

      {view === "playlists" && list && <div>
        <div className="ms-list-bar">
          <Button variant="msText" size="none" onClick={() => { setOpenList(null); setNotice(null); }}><ArrowLeft aria-hidden />All playlists</Button>
          <Button variant="msText" size="none" onClick={() => { const back = deleteStudioPlaylist(list.id); setOpenList(null); setNotice(back ? { tone: "note", text: `Deleted ${list.name}. Your saved songs are untouched`, actions: [undo(`${list.name} is back`, back)] } : KEEPING); settle(); }}>Delete playlist</Button>
        </div>
        <div className="ms-list-head">
          <h3>{list.name}</h3><span>{songCount(listTracks.length)}</span>
          {listTracks.some(playable) && <Button variant="msLine" size="cta" onClick={() => { const first = listTracks.find(playable); if (first) play(first, listTracks); }}><Play className="fill-current" aria-hidden />Play all</Button>}
        </div>
        {listTracks.length ? <ul className="ms-rows">{listTracks.map(t => row(t, listTracks, list))}</ul>
          : <div className="ms-empty ms-empty-small"><p>Nothing in here yet. Open a saved song’s menu and choose Add to playlist.</p><Button variant="msLine" size="field" onClick={() => pick("saved")}>Go to saved songs</Button></div>}
      </div>}

      <p className="ms-foot-note">Nothing plays until you press play. Your songs are kept on this device only.</p>
      <Button variant="msAdd" size="none" data-add-song onClick={e => { setNotice(null); setAdding(e.currentTarget); }}><Plus aria-hidden />Add a song</Button>

      {adding !== false && <AddSongSheet onPreview={onPreview} opener={adding} notice={notice} setNotice={setNotice} onClose={() => setAdding(false)}
        onView={id => { setAdding(false); setNotice(null); show("saved"); setLanding(id); }}
        onPlaylist={(id, from) => { const track = byId.get(id) ?? studio.tracks.find(t => t.id === id); if (track) setSheet({ kind: "playlist", track, from }); }}
        onImported={(text, id) => { setAdding(false); show(id ? "playlists" : "saved", id); setNotice({ tone: "done", text }); }} />}
      {sheet?.kind === "playlist" && <PlaylistSheet track={sheet.track} opener={sheet.from} onClose={() => setSheet(null)} onAdded={lists => {
        const { track } = sheet; setSheet(null);
        setNotice({ tone: "done", text: `Added “${track.title}” to ${listNames(lists.map(p => p.name))}`, actions: [undo(`Took “${track.title}” back out`, () => setInPlaylists(lists.map(p => p.id), track.id, false))] });
      }} />}
      {sheet?.kind === "remove" && <RemoveSheet remove={onRemove} track={sheet.track} lists={playlistsWith(studio, sheet.track.id)} opener={sheet.from} onClose={() => setSheet(null)} onRemoved={(back, also) => { const { track } = sheet; setSheet(null); removed(track, back, also); }} />}
      <ShareCard track={sharing} onClose={() => setSharing(null)} />
    </section>
  );
}

/** Every playlist as its own sleeve, then a place to make one by hand or from a mood. */
function Playlists({ studio, byId, onOpen, onNotice }: { studio: ReturnType<typeof useStudio>; byId: ReadonlyMap<string, StudioTrack>; onOpen: (id: string) => void; onNotice: (notice: Notice | null) => void }) {
  const [name, setName] = useState(""), [problem, setProblem] = useState("");
  const field = useId();
  const create = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { setProblem("Give the playlist a name first."); document.getElementById(field)?.focus(); return; }
    const made = createStudioPlaylist(name);
    if (!made) { onNotice(KEEPING); return; }
    setName(""); onNotice({ tone: "done", text: `Made “${made.name}”` });
  };
  return <>
    {studio.playlists.length > 0
      ? <ul className="ms-sleeves">{studio.playlists.map(p => {
          const first = p.trackIds.flatMap(i => byId.get(i) ?? []).find(t => t.art || t.spotify);
          return <li key={p.id}><button type="button" onClick={() => onOpen(p.id)}><PlaylistCover name={p.name} count={p.trackIds.length} art={first?.art} spotify={first?.spotify} /><span className="ms-title">{p.name}</span><span className="ms-meta">{songCount(p.trackIds.length)}</span></button></li>;
        })}</ul>
      : <p className="ms-hint ms-none-yet">No playlists yet. They’re optional: your saved songs don’t need one.</p>}
    <div className="ms-make">
      <form className="ms-field" onSubmit={create} noValidate>
        <label htmlFor={field}>New playlist name</label>
        <div><input id={field} value={name} maxLength={60} autoComplete="off" placeholder="e.g. Morning Vibes" aria-invalid={problem !== ""} aria-describedby={problem ? `${field}-p` : undefined} onChange={e => { setName(e.target.value); setProblem(""); }} /><Button type="submit" variant="msLine" size="field">Create playlist</Button></div>
        <p className="ms-problem" id={`${field}-p`} role="alert">{problem}</p>
      </form>
      <AIPlaylistCard tracks={studio.tracks} onMade={(id, text) => { onOpen(id); onNotice({ tone: "done", text }); }} onProblem={text => onNotice({ tone: "problem", text })} />
    </div>
  </>;
}

function Eq({ on }: { on: boolean }) {
  return <span className="ls-studio-eq" data-on={on} aria-hidden><i /><i /><i /><i /></span>;
}

/** Draws the branded card at Story size on a canvas and downloads it. */
/** The shareable link: a Melodylust song page with real Spotify audio, or a Spotify search when we have no track id. */
export function shareLink(t: StudioTrack, origin: string) {
  return t.spotify ? `${origin}/song/${t.spotify}` : `https://open.spotify.com/search/${encodeURIComponent(`${t.title} ${t.artist}`)}`;
}

export type ShareMode = "music" | "fashion" | "read";
export type ShareExtra = { label: string; title: string; sub: string; image?: string };

/** What can ride along with the song: Want List pieces and Style Matrix looks for fashion, journal stories for a good read. */
export function shareExtras(mode: ShareMode, wishes: WishItem[]): ShareExtra[] {
  if (mode === "fashion") return [
    ...wishes.filter(w => w.kind === "piece").map(w => ({ label: "Wearing", title: w.name, sub: w.detail || w.from || "", ...(w.image ? { image: w.image } : {}) })),
    ...FIT_ITEMS.flatMap(i => i.looks.map(l => ({ label: "Wearing", title: fitWishName(i, l), sub: `${l.num} — ${l.line}`, image: l.images[0]!.src }))),
  ];
  if (mode === "read") return stories.map(s => ({ label: "Reading", title: s.title, sub: `${s.category} · ${s.date}`, image: s.image }));
  return [];
}

const loadImg = (src: string) => new Promise<HTMLImageElement | null>(r => {
  const img = new Image(); img.crossOrigin = "anonymous"; img.src = src;
  img.onload = () => r(img); img.onerror = () => r(null);
});
function cover(g: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number, rad: number) {
  const s = Math.max(w / img.naturalWidth, h / img.naturalHeight), sw = w / s, sh = h / s;
  g.save(); g.beginPath(); g.roundRect(x, y, w, h, rad); g.clip();
  g.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, x, y, w, h); g.restore();
}
function fitText(g: CanvasRenderingContext2D, text: string, max: number) {
  let t = text; while (t.length > 1 && g.measureText(t).width > max) t = t.slice(0, -2);
  return t === text ? t : `${t.trimEnd()}…`;
}

export async function drawCard(t: StudioTrack, link: string, extra?: ShareExtra | null): Promise<Blob | null> {
  await Promise.all(["900 160px 'WTF Hammer XXX Compressed'", "500 48px Isidora", "900 italic 40px 'Couturier Poster'"].map(f => document.fonts?.load(f).catch(() => null)));
  const W = 1080, H = 1920, c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  const css = getComputedStyle(document.documentElement);
  const v = (n: string, d: string) => css.getPropertyValue(n).trim() || d;
  const fig = v("--color-fig-black", "#0B040B"), fig8 = v("--color-fig-800", "#2D142B"), fig9 = v("--color-fig-900", "#1F0D1E");
  const lime = v("--color-acid-lime", "#D4FF32"), chalk = v("--color-chalk-white", "#FAF9F6"), lilac = v("--color-lilac-fog", "#8E788C");
  const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, fig8); bg.addColorStop(1, fig);
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const art = t.art ? await loadImg(t.art.replace("w=400&h=400", "w=900&h=900").replace("ab67616d00001e02", "ab67616d0000b273")) : null;
  const size = extra ? 620 : 800, ax = (W - size) / 2, ay = extra ? 250 : 290;
  if (art) cover(g, art, ax, ay, size, size, 48);
  g.textAlign = "left"; g.fillStyle = lime; g.font = "900 italic 40px 'Couturier Poster', serif"; g.fillText("Now playing", 140, 210);
  const wy = extra ? 960 : 1200;
  g.fillStyle = lime;
  for (let i = 0; i < 48; i++) { const h = (extra ? 20 : 30) + Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6)) * (extra ? 80 : 140); g.fillRect(140 + i * 16.7, wy - h / 2, 9, h); }
  const ty = extra ? 1140 : 1420;
  g.fillStyle = chalk; g.font = "900 160px 'WTF Hammer XXX Compressed', Impact, sans-serif"; g.fillText(fitText(g, t.title.toUpperCase(), 800), 140, ty);
  g.fillStyle = lilac; g.font = "500 48px Isidora, sans-serif"; g.fillText(fitText(g, t.artist, 800), 140, ty + 70);
  if (extra) {
    const by = ty + 110, bh = 330;
    g.fillStyle = fig9; g.beginPath(); g.roundRect(140, by, 800, bh, 36); g.fill();
    const ex = extra.image ? await loadImg(extra.image) : null;
    if (ex) cover(g, ex, 165, by + 25, 280, 280, 24);
    const tx = ex ? 480 : 180, tw = 940 - tx - 30;
    g.fillStyle = lime; g.font = "900 italic 34px 'Couturier Poster', serif"; g.fillText(extra.label, tx, by + 85);
    g.fillStyle = chalk; g.font = "900 72px 'WTF Hammer XXX Compressed', Impact, sans-serif";
    const words = extra.title.toUpperCase().split(" "); let line = "", lines: string[] = [];
    for (const w of words) { const n = line ? `${line} ${w}` : w; if (g.measureText(n).width > tw && line) { lines.push(line); line = w; } else line = n; }
    lines.push(line); lines = lines.slice(0, 3);
    lines.forEach((l, i) => g.fillText(fitText(g, l, tw), tx, by + 165 + i * 68));
    g.fillStyle = lilac; g.font = "500 28px Isidora, sans-serif"; g.fillText(fitText(g, extra.sub, tw), tx, by + 165 + lines.length * 68 - 8);
  }
  g.fillStyle = lilac; g.font = "500 30px Isidora, sans-serif"; g.fillText(`Listen: ${link.replace(/^https?:\/\//, "").slice(0, 48)}`, 140, 1640);
  const mark = await loadImg(logo);
  if (mark) g.drawImage(mark, 140, 1675, 130 * mark.naturalWidth / mark.naturalHeight, 130);
  else { g.fillStyle = chalk; g.font = "500 34px Isidora, sans-serif"; g.fillText("MELODYLUST", 140, 1752); }
  return new Promise(r => { try { c.toBlob(b => r(b), "image/png"); } catch { r(null); } });
}

const MODES: { id: ShareMode; label: string }[] = [{ id: "music", label: "Just music" }, { id: "fashion", label: "Music + fashion" }, { id: "read", label: "Music + good read" }];

function ShareCard({ track, onClose }: { track: StudioTrack | null; onClose: () => void }) {
  const wishes = useWishlist();
  const [mode, setMode] = useState<ShareMode>("music");
  const [pick, setPick] = useState(0);
  if (!track) return null;
  const options = shareExtras(mode, wishes);
  const extra = options[Math.min(pick, options.length - 1)] ?? null;
  const link = typeof window !== "undefined" ? shareLink(track, window.location.origin) : "";
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="ls-studio-dialog max-h-[92vh] max-w-sm overflow-y-auto">
        <DialogHeader><DialogTitle>Share “{track.title}”</DialogTitle></DialogHeader>
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="What to share">
          {MODES.map(m => <button key={m.id} type="button" role="radio" aria-checked={mode === m.id} onClick={() => { setMode(m.id); setPick(0); }}
            className={`rounded-full px-3 py-1.5 text-xs transition-colors ${mode === m.id ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}`}>{m.label}</button>)}
        </div>
        {mode !== "music" && <select value={pick} onChange={e => setPick(Number(e.target.value))} aria-label={mode === "fashion" ? "Fashion piece" : "Good read"} className="ls-studio-btn w-full rounded-lg bg-secondary px-3 py-2 text-sm">
          {options.map((o, i) => <option key={`${o.title}-${i}`} value={i}>{o.title}</option>)}
        </select>}
        <div className="ls-share-card relative overflow-hidden rounded-3xl p-5">
          {track.art && <img src={track.art} alt="" className={`${extra ? "mx-auto w-3/4" : "w-full"} aspect-square rounded-2xl object-cover`} />}
          <span className="ls-share-vinyl" aria-hidden />
          <div className="mt-3 flex items-end justify-between gap-2">
            <div className="min-w-0"><p className="ls-share-title truncate">{track.title}</p><p className="truncate text-sm text-muted-foreground">{track.artist}</p></div>
            <span className="flex items-center gap-1.5 text-xs text-primary"><Eq on />Now playing</span>
          </div>
          {extra && <div className="mt-3 flex items-center gap-3 rounded-2xl bg-secondary p-2.5">
            {extra.image && <img src={extra.image} alt="" className="size-16 shrink-0 rounded-xl object-cover" />}
            <div className="min-w-0"><p className="ls-share-extra-label">{extra.label}</p><p className="ls-share-extra-title line-clamp-2">{extra.title}</p><p className="truncate text-xs text-muted-foreground">{extra.sub}</p></div>
          </div>}
          <img src={logo} alt="Melodylust" className="mt-3 h-12 w-auto" width={448} height={209} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={() => { void navigator.clipboard?.writeText(link).then(() => toast("Link copied"), () => toast("Couldn't copy the link")); }}><Link2 className="size-4" />Copy link</Button>
          <Button onClick={async () => {
            const blob = await drawCard(track, link, extra);
            if (!blob) { toast("Couldn't make the image"); return; }
            const name = `${track.title.replace(/\W+/g, "-").toLowerCase()}-story.png`;
            const file = new File([blob], name, { type: "image/png" });
            if (navigator.canShare?.({ files: [file] })) {
              try { await navigator.share({ files: [file], title: track.title, text: `${track.title} · ${track.artist} ${link}` }); return; } catch (e) { if ((e as Error).name === "AbortError") return; }
            }
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a"); a.href = url; a.download = name; a.click();
            setTimeout(() => URL.revokeObjectURL(url), 2000);
            toast("Story card downloaded", { description: "Add it to your Instagram Story and paste the copied link as a link sticker." });
            void navigator.clipboard?.writeText(link).catch(() => null);
          }}><Download className="size-4" />Story card</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

const EXAMPLES = ["Front row at a fall show", "A Sunday thrift run", "Getting ready for a night out"];

/** The Studio's AI playlist generator: describe a mood, a look or an occasion, pick a length, and a new playlist is made
 *  from songs already in the Studio: the AI can only choose among them, never add one, and is never sent a song whose
 *  details came from a Spotify link. With no AI configured, or when it can't answer, the prompt's words pick the songs on
 *  this device instead, and the message says which made it. The songs it picks aren't marked as saved. */
function AIPlaylistCard({ tracks, onMade, onProblem }: { tracks: readonly StudioTrack[]; onMade: (id: string, text: string) => void; onProblem: (text: string) => void }) {
  const [prompt, setPrompt] = useState("");
  const [length, setLength] = useState<number>(10);
  const [busy, setBusy] = useState(false);
  const field = useId();
  const pool = tracks.filter(playable), slim = ({ id, title, artist, genre }: StudioTrack) => ({ id, title, artist, ...(genre ? { genre } : {}) });
  const make = (playlist: AIPlaylist, by: string) => {
    const p = createStudioPlaylist(playlist.title);
    if (!p) { onProblem(KEEPING.text); return; }
    for (const pick of playlist.picks) setInPlaylist(p.id, pick.id, true);
    setPrompt("");
    onMade(p.id, `Made “${p.name}” with ${songCount(playlist.picks.length)}, ${by}`);
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const text = prompt.trim();
    if (text.length < 2 || busy) return;
    setBusy(true);
    try {
      const answer = await generateAIPlaylist({ data: { prompt: text, length, candidates: pool.filter(t => !t.pasted).map(slim) } }).catch(() => null);
      if (answer?.playlist) return make(answer.playlist, "picked by AI");
      const local = localPlaylist(text, pool.map(slim), length);
      if (local) return make(local, answer?.status === "rate_limited" ? "matched on your words because AI is busy" : "matched on your words");
      onProblem("Nothing here fits that yet. Try a mood, an occasion or an artist you’ve saved.");
    } finally { setBusy(false); }
  };
  return (
    <form className="ms-field ms-ai" onSubmit={submit} aria-busy={busy}>
      <label htmlFor={field}>Or describe a mood and let AI pick</label>
      <textarea id={field} value={prompt} onChange={e => setPrompt(e.target.value)} rows={2} maxLength={200} placeholder={EXAMPLES[0]} />
      <div className="ms-ideas" role="group" aria-label="Try one of these">{EXAMPLES.map(x => <Button key={x} variant="msText" size="none" onClick={() => setPrompt(x)}>{x}</Button>)}</div>
      <div className="ms-ai-go">
        <div className="ms-lengths" role="group" aria-label="How many songs">{AI_PLAYLIST_LENGTHS.map(n => <Button key={n} variant="msTab" size="cta" aria-pressed={length === n} aria-label={`${n} songs`} onClick={() => setLength(n)}>{n}</Button>)}</div>
        <Button type="submit" variant="msLine" size="field" disabled={busy || prompt.trim().length < 2}>{busy && <Loader2 className="animate-spin" aria-hidden />}{busy ? "Making it" : "Make playlist"}</Button>
      </div>
    </form>
  );
}

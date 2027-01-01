// The house pages (/house/<id>): one fashion house's music, its shows and films, and where every claim comes from.
// Plain data and pure helpers, so a new house is an entry in HOUSES and the page never has to change.
// Levi's is the first. Its content is the "Spin Cycle" Runway Sound Report (1 January 2027) with the advert songs around it;
// what that report still marks as unconfirmed (three films' stylists, Valentino's show music) is left out, never filled in.
import type { HomeTrack } from "./editorial-home";

export type HouseSource = { label: string; url: string };
export type HouseSong = {
  id: string; title: string; artist: string;
  /** Null when Spotify has no version that plays; the row then says so and has no play button. */
  spotify: string | null;
  /** Spotify's cover hash. */
  cover: string | null;
  /** The film, show or record where the song met the house. */
  where: string;
  year: number;
  /** A line under it: a chart peak, or how this recording differs from the one that was heard. */
  note?: string;
};
export type HouseEntry = { id: string; when: string; title: string; text: string; /** The song on this page that was heard there. */ song?: string; /** The music, when it isn't one song on this page. */ music?: string; credit?: { role: string; name: string; note: string }; links: HouseSource[] };

export type House = {
  id: string; name: string; kicker: string; deck: string; description: string;
  report: { title: string; date: string };
  /** What a song's setting is called here: a runway house says "Collection". */
  labels: { entries: string; where: string };
  /** Song ids for the short list at the top, and where that choice comes from. */
  picks: { ids: string[]; note: string };
  songs: HouseSong[];
  entries: { title: string; list: HouseEntry[] }[];
  story: { title: string; paragraphs: string[]; facts: { title: string; text: string }[]; reads: (HouseSource & { text: string })[]; sources: HouseSource[] };
};

const LEVIS: House = {
  id: "levis",
  name: "Levi’s",
  kicker: "The House / Runway & Film Sound Archive",
  deck: "From the 1985 launderette to the Fall 2026 runway, told through the songs.",
  description: "The songs behind Levi’s: the commercials from 1985 on, the denim on the Fall 2026 runway, the stylists and the sources.",
  report: { title: "Spin Cycle", date: "1 January 2027" },
  labels: { entries: "Runway & films", where: "Film or show" },
  picks: { ids: ["grapevine", "leviis-jeans", "break-free"], note: "Chosen from the Spin Cycle report, not by streaming plays." },
  songs: [
    { id: "grapevine", title: "I Heard It Through the Grapevine", artist: "Marvin Gaye", spotify: "1tqT6DhmsrtQgyCKUwotiw", cover: "aff6573c5110e0732fbab3d8", where: "Launderette", year: 1985, note: "The film used a near copy; this is the original" },
    { id: "wonderful-world", title: "Wonderful World", artist: "Sam Cooke", spotify: "37mNVxRI3YopQFD1Geq238", cover: "dd23477c13ce18b407fc7266", where: "Bath", year: 1986 },
    { id: "each-time", title: "Each Time You Break My Heart", artist: "Nick Kamen", spotify: "4a0uOr9Z3fI2lZSiYsrAXF", cover: "8a6cac1906abdfb88e619c70", where: "Nick Kamen’s debut single", year: 1986, note: "By the Launderette star, not from a film" },
    { id: "stand-by-me", title: "Stand By Me", artist: "Ben E. King", spotify: "7jmHyHMEqm9MJWiMAneF05", cover: "492d1fbc99ce045b8dd63244", where: "Entrance", year: 1987, note: "UK no. 1" },
    { id: "when-a-man", title: "When a Man Loves a Woman", artist: "Percy Sledge", spotify: "51FpzuGkRYXFgsE2zXt9av", cover: "a51ddfe4339af9f97596aeaf", where: "Commercial", year: 1987, note: "UK no. 2" },
    { id: "cmon-everybody", title: "C’mon Everybody", artist: "Eddie Cochran", spotify: "3kEnKwF8IbvTwUuubZb17q", cover: "9faa93ae6fbf703b1aa1e3df", where: "Commercial", year: 1988 },
    { id: "the-joker", title: "The Joker", artist: "Steve Miller Band", spotify: "1bp2IO61zbQrbWNmKKxg3f", cover: "375445cc7a2aedff11361b51", where: "Commercial", year: 1990, note: "UK no. 1" },
    { id: "should-i-stay", title: "Should I Stay or Should I Go", artist: "The Clash", spotify: "39shmbIHICJ2Wxnk1fPSdz", cover: "280b72ca76b4734debfc190e", where: "Pool Hall", year: 1991, note: "UK no. 1" },
    { id: "20th-century-boy", title: "20th Century Boy", artist: "T. Rex", spotify: "66hdYurKbEfP74fvWtR7mj", cover: "64ea3accaa144c4e66da9ab4", where: "Commercial with Brad Pitt", year: 1991 },
    { id: "mad-about-the-boy", title: "Mad About the Boy", artist: "Dinah Washington", spotify: "7IzM9MZqLOEICVk8luHs3P", cover: "25588856aca048f145bf92cc", where: "Commercial", year: 1992 },
    { id: "piece-of-my-heart", title: "Piece of My Heart", artist: "Erma Franklin", spotify: "2GbePPrWWSRxcmW6QRSPae", cover: "499c79a2593b6165db4e47b7", where: "Commercial", year: 1992 },
    { id: "inside", title: "Inside", artist: "Stiltskin", spotify: null, cover: null, where: "Creek", year: 1994, note: "UK no. 1" },
    { id: "turn-on", title: "Turn On, Tune In, Cop Out", artist: "Freak Power", spotify: "2SC4TS2QvUcKvXRFGgyyDc", cover: "d9ad2428e2a5b4cdec45fd7b", where: "Taxi", year: 1995 },
    { id: "boombastic", title: "Boombastic", artist: "Shaggy", spotify: "4fxF8ljwryMZX5c9EKrLFE", cover: "11394cad51642144dc4014b3", where: "Commercial", year: 1995, note: "UK no. 1" },
    { id: "spaceman", title: "Spaceman", artist: "Babylon Zoo", spotify: "0uQcP7QVoLvaFsORsdrgNh", cover: "c313153da427c8d0f3cf9179", where: "Commercial", year: 1996, note: "UK no. 1" },
    { id: "underwater-love", title: "Underwater Love", artist: "Smoke City", spotify: "1vahbgf2hkAjBvYRtIo09F", cover: "0477dd8444fff100e43d2f58", where: "Mermaids", year: 1997, note: "UK no. 4" },
    { id: "nanny", title: "A Nanny in Manhattan", artist: "Lilys", spotify: "7KiUmY0FvIsAESslbud5Hh", cover: "421e00c410fbd805fc9385f7", where: "Daytrippers", year: 1998 },
    { id: "whine-and-grine", title: "Whine and Grine", artist: "Prince Buster", spotify: "78VVLciDsGZKw5m1OtPDrA", cover: "f9839239ab79e1ddac28c207", where: "Commercial", year: 1998, note: "The film used a 1998 remake; this is an older recording" },
    { id: "flat-beat", title: "Flat Beat", artist: "Mr. Oizo", spotify: "0LjTqBwFKfblqnuuDCH2Sw", cover: "4fd1a85cec54a984ea764a48", where: "The Flat Eric films", year: 1999, note: "UK no. 1" },
    { id: "dirge", title: "Dirge", artist: "Death in Vegas", spotify: "015SmK4Fvjv13dVwtGoMC0", cover: "ec01d1908d34b912188bb6e8", where: "Commercial", year: 2000 },
    { id: "before-you-leave", title: "Before You Leave", artist: "Pepe Deluxé", spotify: "4N3Jl4jwVxGikyM2FLU7Us", cover: "002ec549c777e41dfa2808ca", where: "Commercial", year: 2001 },
    { id: "crazy-beat", title: "Crazy Beat", artist: "Blur", spotify: "3bnMe7aKYbkW0EiCWp4yEW", cover: "284fa33760729a250db3688d", where: "Commercial", year: 2003 },
    { id: "54-46", title: "54-46 Was My Number", artist: "Toots & The Maytals", spotify: "1q8gelFgFYUwoWpQV7WNCe", cover: "c22424eb54f4132e30efa886", where: "501 at 150", year: 2023 },
    { id: "leviis-jeans", title: "LEVII’S JEANS", artist: "Beyoncé feat. Post Malone", spotify: "2UDARQiksl207HcSduDpov", cover: "208e593c3565dae1295b5a26", where: "Launderette with Beyoncé", year: 2024 },
    { id: "break-free", title: "I Want to Break Free", artist: "Queen", spotify: "7iAqvWLgZzXvH38lA06QZg", cover: "e8b066f70c206551210d902b", where: "sacai, Men’s Fall 2026", year: 2026 },
    { id: "get-up", title: "Get Up Offa That Thing", artist: "James Brown", spotify: "2PtNsHZ2c66EuKm2DNKMrp", cover: "b55865484ae997af607c99b7", where: "Backstory", year: 2026 },
  ],
  entries: [
    { title: "On the runway", list: [
      { id: "sacai-26", when: "2026", title: "sacai, Men’s Fall", text: "Chitose Abe cut stiff, dark denim into tailoring, rounded the jackets and added leather biker detail. Paris, Carreau du Temple, 25 January.", song: "break-free", links: [{ label: "Numéro report", url: "https://numero.com/en/fashion/fashion-week-en/a-well-conducted-chaos-at-the-sacai-show/" }, { label: "WWD review", url: "https://wwd.com/runway/mens-fall-2026/paris/sacai/review/" }] },
      { id: "junya-26", when: "2026", title: "Junya Watanabe Man, Fall", text: "Jeans jackets in black, tailored closely enough for a wedding, shown among café tables with long wool coats.", music: "Miles Davis; the piece isn’t named", links: [{ label: "WWD review", url: "https://wwd.com/runway/mens-fall-2026/paris/junya-watanabe-man/review/" }] },
      { id: "junya-25", when: "2025", title: "Junya Watanabe Man, Fall", text: "Levi’s jeans under buffalo plaid and Prince of Wales check: the outdoorsman, dressed with care.", music: "Folk and country; no song named", links: [{ label: "Hypebeast gallery", url: "https://hypebeast.com/2025/1/junya-watanabe-man-fw25-paris-fashion-week-collection" }] },
      { id: "valentino-21", when: "2021", title: "Valentino, Spring", text: "Pierpaolo Piccioli recut the 1969 517 bootcut, roomy and mannish, against lace and ladylike shoes. Milan, Fonderia Macchi.", links: [{ label: "Vogue Hong Kong report", url: "https://www.voguehk.com/en/article/runway/valentino-presents-easy-glamour-for-spring-summer-2021/" }] },
    ] },
    { title: "The films, and who dressed them", list: [
      { id: "backstory", when: "2026", title: "Backstory", text: "Doechii, ROSÉ, Questlove and others, filmed from behind. Directed by Kim Gehrig.", song: "get-up", credit: { role: "Costume designer", name: "April Napier", note: "Credited on the director’s site" }, links: [{ label: "Watch", url: "https://www.levistrauss.com/2026/02/08/levis-behind-every-original/" }, { label: "Credits", url: "https://www.kimgehrig.com/work?id=strangers" }] },
      { id: "launderette-24", when: "2024", title: "Launderette, with Beyoncé", text: "A denim cowboy hat, a white tee and the same coin-operated calm. Directed by Melina Matsoukas.", song: "leviis-jeans", credit: { role: "Styled by", name: "Mobolaji Dawodu", note: "Credited on models.com" }, links: [{ label: "Watch", url: "https://www.youtube.com/watch?v=q40oimgnN00" }, { label: "Credits", url: "https://models.com/work/levis-levis-x-beyonce-chapter-1-launderette" }] },
      { id: "launderette-85", when: "1985", title: "Launderette", text: "Nick Kamen strips to white boxers and waits for his 501s. Directed by Roger Lyons.", song: "grapevine", credit: { role: "Styled by", name: "Ray Petri", note: "Named by Lürzer’s Archive. Petri led Buffalo, the London collective that first put Kamen on the cover of The Face" }, links: [{ label: "Watch", url: "https://www.youtube.com/watch?v=Q56M5OZS1A8" }, { label: "Credits", url: "https://www.luerzersarchive.com/levis-1985-laundrette/" }] },
    ] },
  ],
  story: {
    title: "A man undressed, and the charts moved",
    paragraphs: [
      "On Boxing Day 1985, British television showed Nick Kamen walk into a launderette, strip to white boxers and wait for his 501s. John Hegarty and Barbara Noakes created it, and the door opened on the bass line of “I Heard It Through the Grapevine.”",
      "For the next fourteen years a Levi’s commercial could do the work of a radio station: seven of its songs reached number one in the UK. The runway has since picked up the same habit. Choose the denim, then choose the song that explains it.",
    ],
    facts: [
      { title: "The recording was a double", text: "Lürzer’s Archive credits Karl Jenkins and Mike Ratledge with a near copy made for the film. Marvin Gaye’s original went back into the UK chart and reached number 8 in 1986." },
      { title: "Where the dates differ", text: "One song list dates Launderette to 1986; Levi’s own history says 1985, used here. “A Nanny in Manhattan” is given as both 1997 and 1998." },
      { title: "What can’t play here", text: "Spotify has Stiltskin’s “Inside”, but no version of it plays in the US. It can still be saved." },
    ],
    reads: [
      { label: "The inside story of “Laundrette”", url: "https://www.marketingweek.com/levis-laundrette-sales-boost/", text: "Marketing Week on the insight behind the film and the 800% rise in sales." },
      { label: "Inside Levi’s hit-making ads of the 90s", url: "https://uk.news.yahoo.com/oh-god-t-inside-levi-081946039.html", text: "How Stiltskin, Babylon Zoo and Mr. Oizo got from a casting room to number one." },
      { label: "The industry remembers Nick Kamen", url: "https://wwd.com/feature/industry-pays-tribute-levis-launderette-advert-model-nick-kamen-1234818548/", text: "WWD on Kamen, his brother Barry and the stylists of the Buffalo collective." },
      { label: "Levi’s and sacai, third time", url: "https://wwd.com/sourcing-journal/sj-denim/levis-sacai-reunite-third-collaboration-selvedge-denim-1239241828/", text: "WWD on the selvedge collection that reached stores in autumn 2026." },
    ],
    sources: [
      { label: "Levi Strauss & Co. on Launderette", url: "https://www.levistrauss.com/2020/11/19/levis-laundrette-ad-reignited-the-501/" },
      { label: "Levi Strauss & Co. on its stars", url: "https://levistrauss.com/2019/01/09/levis-launchpad-stars-starred-lsco" },
      { label: "Levi Strauss & Co. on Backstory", url: "https://www.levistrauss.com/2026/02/08/levis-behind-every-original/" },
      { label: "Fashion Soundtrack’s advert list", url: "https://www.fashionsoundtrack.co.uk/2013/09/25/levis-music-history/" },
      { label: "tnocs on the chart peaks", url: "https://tnocs.com/?p=13746" },
      { label: "The UK Number Ones Blog", url: "https://number1sblog.com/tag/levis-jeans" },
      { label: "Lürzer’s Archive", url: "https://www.luerzersarchive.com/levis-1985-laundrette/" },
      { label: "Branding in Asia", url: "https://www.brandinginasia.com/music-maketh-ad-will-work-levis/" },
      { label: "Universal Music Publishing on the 501 at 150", url: "https://www.umusicpub.com/ae/news/toots-and-the-maytals-levis-501" },
      { label: "Complex on Beyoncé’s Launderette", url: "https://www.complex.com/style/a/tracewilliamcowen/beyonce-levis-underwear-video" },
    ],
  },
};

export const HOUSES: readonly House[] = [LEVIS];
export const houseById = (id: string): House | undefined => HOUSES.find(h => h.id === id);

export const songLink = (song: HouseSong) => song.spotify ? `https://open.spotify.com/track/${song.spotify}` : "";
export const songCover = (song: HouseSong) => song.cover ? `https://i.scdn.co/image/ab67616d0000b273${song.cover}` : undefined;

/** The songs the player can take, in the order given. */
export const houseQueue = (house: House, songs: readonly HouseSong[] = house.songs): HomeTrack[] =>
  songs.filter(s => s.spotify).map(s => ({ title: s.title, artist: s.artist, link: songLink(s), house: house.name, show: String(s.year), art: songCover(s) }));

/** Where and when a song was heard; a show that already names its year isn't given it twice. */
export const heardAt = ({ where, year }: HouseSong) => where.includes(String(year)) ? where : `${where}, ${year}`;

export const SORTS = { newest: "Year — newest first", oldest: "Year — oldest first", title: "Song title A–Z", artist: "Artist A–Z" } as const;
export type Sort = keyof typeof SORTS;
export type SongView = { decade: number | null; year: number | null; sort: Sort };
export const ALL_SONGS: SongView = { decade: null, year: null, sort: "newest" };

const decadeOf = (year: number) => Math.floor(year / 10) * 10;
const newestFirst = (values: number[]) => [...new Set(values)].sort((a, b) => b - a);
export const decadesOf = (songs: readonly HouseSong[]) => newestFirst(songs.map(s => decadeOf(s.year)));
/** The years that have a song, within the chosen decade, so no choice ever comes up empty. */
export const yearsOf = (songs: readonly HouseSong[], decade: number | null) => newestFirst(songs.filter(s => decade === null || decadeOf(s.year) === decade).map(s => s.year));

/** A changed decade lets go of a year outside it. */
export const withDecade = (view: SongView, decade: number | null): SongView =>
  ({ ...view, decade, year: view.year !== null && decade !== null && decadeOf(view.year) !== decade ? null : view.year });

const byName = (a: string, b: string) => a.replace(/^the /i, "").localeCompare(b.replace(/^the /i, ""), "en", { sensitivity: "base", numeric: true });
export function viewSongs(songs: readonly HouseSong[], { decade, year, sort }: SongView): HouseSong[] {
  const shown = songs.filter(s => (decade === null || decadeOf(s.year) === decade) && (year === null || s.year === year));
  const order: Record<Sort, (a: HouseSong, b: HouseSong) => number> = {
    newest: (a, b) => b.year - a.year, oldest: (a, b) => a.year - b.year,
    title: (a, b) => byName(a.title, b.title), artist: (a, b) => byName(a.artist, b.artist) || a.year - b.year,
  };
  return shown.sort(order[sort]);
}

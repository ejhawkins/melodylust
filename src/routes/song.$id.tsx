import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { getSpotifyTrack } from "@/lib/spotify-track.functions";
import { SharedSong } from "@/components/editorial/SharedSong";
import { knownSong, runwaySong } from "@/lib/song-page";

export const Route = createFileRoute("/song/$id")({
  loader: async ({ params }) => {
    if (!/^[A-Za-z0-9]{22}$/.test(params.id)) throw notFound();
    const track = knownSong(params.id) ?? await getSpotifyTrack({ data: { id: params.id } });
    if (!track) throw notFound();
    return track;
  },
  head: ({ loaderData: t }) => {
    const title = t ? `${t.title} — ${t.artist} · Melodylust` : "Shared song · Melodylust";
    const show = t && runwaySong(t.id);
    const description = show ? `Heard at ${show.house}, ${show.show}. Listen to ${show.title} by ${show.artist}, shared from Melodylust.` : t ? `Listen to ${t.title} by ${t.artist}, shared from the Melodylust Studio.` : "A song shared from the Melodylust Studio.";
    return { meta: [
      { title }, { name: "description", content: description },
      { property: "og:title", content: title }, { property: "og:description", content: description },
      { property: "og:type", content: "music.song" }, { name: "twitter:card", content: "summary_large_image" },
      ...(t?.art ? [{ property: "og:image", content: t.art }, { name: "twitter:image", content: t.art }] : []),
    ] };
  },
  notFoundComponent: () => (
    <main className="ls-song-page grid min-h-screen place-items-center p-6 text-center">
      <div><h1 className="ls-studio-title">Song not found</h1><Link to="/listening-room" className="mt-4 inline-block text-primary underline">Open the Listening Room</Link></div>
    </main>
  ),
  component: SongPage,
});

function SongPage() {
  return <SharedSong song={Route.useLoaderData()} />;
}

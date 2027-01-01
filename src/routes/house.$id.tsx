// A fashion house's page. Every house is an entry in src/lib/houses.ts; an id with no entry is a 404.
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useState } from "react";
import { FashionMusicSearch } from "@/components/FashionMusicSearch";
import { EditorialPlayer } from "@/components/editorial/EditorialPlayer";
import { HousePage } from "@/components/editorial/HousePage";
import { playlist } from "@/data/home";
import { houseById, houseQueue } from "@/lib/houses";

export const Route = createFileRoute("/house/$id")({
  loader: ({ params }) => {
    const house = houseById(params.id);
    if (!house) throw notFound();
    return house;
  },
  head: ({ loaderData: house }) => {
    const title = house ? `${house.name} — The House · Melodylust` : "House not found · Melodylust";
    const description = house?.description ?? "A house that isn’t in the archive yet.";
    return { meta: [
      { title }, { name: "description", content: description },
      { property: "og:title", content: title }, { property: "og:description", content: description },
      { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
    ] };
  },
  notFoundComponent: () => (
    <main className="eh grid place-items-center p-6 text-center">
      <div><h1 className="hs-title">That house isn’t in the archive yet</h1><Link to="/home" className="mt-4 inline-block underline underline-offset-4">Back to Melodylust</Link></div>
    </main>
  ),
  component: House,
});

function House() {
  const house = Route.useLoaderData();
  const [finding, setFinding] = useState(false);
  return <EditorialPlayer key={house.id} queue={houseQueue(house)}>
    <HousePage house={house} onSearch={() => setFinding(open => !open)} searchOpen={finding} />
    <FashionMusicSearch open={finding} onOpenChange={setFinding} playlist={playlist.tracks} />
  </EditorialPlayer>;
}

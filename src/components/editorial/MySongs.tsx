// My Songs on the Editorial Home: where songs go in. What is saved here stands on the Play List posters above and is what
// "Style my list" dresses. It is the Listening Room's own collection, on chalk, played by this page's player, which reports what
// it is doing, so a row can say Playing or Paused.
import { useEffect, useRef } from "react";
import { ListenStudio } from "@/components/ListenStudio";
import { songQueue, songSound } from "@/lib/editorial-home";
import { fileListedSongs, removeSong } from "@/lib/want-songs";
import { useWishlist } from "@/lib/wishlist";
import { usePlayerIfAny } from "./EditorialPlayer";

export function MySongs() {
  const player = usePlayerIfAny(), wishes = useWishlist();
  // Songs put on the Want List any other way are saved here too, each tried once per visit so a full browser can't loop.
  const tried = useRef(new Set<string>());
  useEffect(() => { fileListedSongs(tried.current); }, [wishes]);
  const sound = player && player.track.house === "My Songs" ? songSound(player, player.track.link) : "off";
  return <ListenStudio
    onRemove={removeSong}
    nowPlaying={sound !== "off" ? `${player!.track.title} — ${player!.track.artist}` : undefined}
    playerSays={sound === "off" ? undefined : sound}
    onToggle={player?.toggle}
    onPreview={() => { if (player?.playing) player.toggle(); }}
    onPlay={(songs, at) => player?.playList(songQueue(songs), at)} />;
}

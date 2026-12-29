# My Songs: flow and states

One collection, kept on the reader's device. Saving, organising and playing are three separate presses.

- **`/home`:** My Songs is the Want List's input (it replaced the typed "Your rotation" form). Everything saved there stands on the Play List posters above it, once each, and up to ten of the latest songs are what "Style my list" dresses. Songs added from a Spotify link are never sent to styling. Songs already on the Want List are filed in My Songs automatically; removing a song in either place removes it from both, with Undo.
- **Listening Room:** the My Songs section below.

```
My Songs ── Saved songs ── row ── Play / Pause
   │                         └── More ── Add to playlist · Share · Remove from saved songs
   ├── Playlists ── open one ── Play all · Take out of this playlist · Delete playlist
   │        └── New playlist · Describe a mood
   └── + Add a song ── Search songs ─┬─ Play preview
                    ├─ Paste link ───┼─ Save song ── "Saved to your songs" ── Undo · Add to playlist
                    └─ Bring in a list └─ Already in your songs ── View song
Add to playlist ── tick any, or create one ── Add to selected · Not now
```

| Where | State | What the reader gets |
| --- | --- | --- |
| Saved songs | Empty | "Your favourites start here", Add your first song |
| | Row | Cover or plain record, title, artist, Saved, Play, More |
| | In the player | `/home` posters: Playing or Paused, as Spotify reports. Listening Room: "In the player", because its player reports nothing |
| | No playable source | "No preview", or a link to Apple Music. It stays saved |
| | Removed | Undo. If it's in playlists, a sheet asks first; it stays in them unless the box is ticked |
| Search | Idle | Melodylust's picks, labelled as not saved |
| | Looking, found, no match | Progress, results, or "Could not find this song." with retry and manual entry |
| | Apple Music down | Says so, still shows Melodylust's own matches, offers a retry |
| Paste link | Found | "Is this the one?", then Save song |
| | Album or playlist link | Explains, and offers Bring in a list |
| | Not a song link, unknown, Spotify down | Says which, keeps the text, offers manual entry (and a retry when Spotify is down) |
| Saving | Saved | Shown only once the browser has kept it. Instant, so there is no waiting state |
| | Already saved | "Already in your songs", View song |
| | Failed | Says it wasn't saved, keeps the input, Try again |
| Add to playlist | Nothing new ticked | Add to selected is off |
| | Already in one | Ticked and locked, marked as there |
| Playlists | None, or an empty one | Says they're optional, or how to fill it |
| Anywhere | Browser keeps nothing | A warning above the list |

Songs a reader had put in playlists or imported become saved songs on their first visit. Their playlists don't change.

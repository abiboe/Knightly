# Privacy and local storage

Knightly uses a public Chess.com username. It does not ask for your Chess.com password, read Chrome sign-in cookies or send moves to an online engine.

| Action | Data used |
| --- | --- |
| Connect, switch or refresh a profile | Public username in requests to api.chess.com for the profile, ratings, archive index and completed games |
| Display a profile photo | If supplied, a public image request to images.chesscomfiles.com under the user uploads path |
| Open a PGN | The text pasted or selected through Android's file picker |
| Play, analyze, request a hint | Positions and moves passed to native Stockfish on Android or a local browser worker |
| Share game | The selected PGN text can include player names, game links, timestamps and comments. Android opens the system chooser. The app has no automatic recipient. A browser without a share sheet saves a PGN file. |
| Open an external credit link | The selected HTTPS page opens in the device browser |

Network providers can observe normal request metadata, including the device IP address. Profile API requests omit credentials. The app has no analytics SDK or remote account service. Android requires the INTERNET permission for sync. Imported games and practice positions do not need network access.

## Data kept on this device

- Android copies the bundled Stockfish network into private app storage. Tapping **Review** in history submits positions to a local foreground service that can continue while minimized. Its notification contains position counts and a Stop action. Notification visibility depends on the phone's settings. Use **Stop reviews** inside Knightly if the notification is hidden. Merely opening the library or syncing a profile never submits a background job.
- The service saves completed results in private files until the app collects them. Android can interrupt unfinished work when you remove the task or stop the app.
- A JSON export includes local preferences, profiles, favorites, accuracy estimates and saved games or variations. It omits downloaded archive months and engine score caches. Treat exports as personal data. Clearing app storage does not erase copies you saved elsewhere.

- WebView local storage holds profile names and summaries, archive lists, favorites, settings, pending game IDs and review speeds, estimated accuracy, one ordinary practice game and saved review variations. A game identifier or move sequence can form part of a storage key. Partial and complete engine evaluations are cached in IndexedDB.
- IndexedDB stores monthly game records, including public PGNs, and completed analysis scores. A completed review can be reopened offline if its data is still present.
- The system can evict cached data under storage pressure. Android backup is disabled in the manifest. Switching profiles keeps previous data. Other users of the same unlocked app can see saved profiles and practice.
- The debug package can log rendering times, page visibility, engine thread count and review events. Measurement mode logs the size of a share and whether it includes a game link and the full text. It omits the actual URL and moves. The optional foreground endurance test uses synthetic games and logs only counts and elapsed times. Local test screenshots can show names, ratings and positions. Never include real user screenshots or PGNs in a public report without permission.

To erase this installation's local records, use Android Settings → Apps → Knightly → Storage → Clear data. This removes all local profiles, saved games, analysis and preferences for that package. It does not change the Chess.com account. Browser deployments keep separate site storage.

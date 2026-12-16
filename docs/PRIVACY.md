# Privacy and local storage

Knightly uses a public Chess.com username. It does not ask for your Chess.com password, read Chrome sign-in cookies or send moves to an online engine.

| Action | Data used |
| --- | --- |
| Connect, switch or refresh a profile | Public username in requests to api.chess.com for the profile, ratings, archive index and completed games |
| Display a profile photo | If supplied, a public image request to images.chesscomfiles.com under the user uploads path |
| Open a PGN | The text pasted or selected through Android's file picker |
| Play, analyze, request a hint | Positions and moves passed to a local Stockfish worker |
| Open an external credit link | The selected HTTPS page opens in the device browser |

Network providers can observe normal request metadata, including the device IP address. Profile API requests omit credentials. The app has no analytics SDK or remote account service. Android requires the INTERNET permission for sync. Imported games and practice positions do not need network access.

## Data kept on this device

- WebView local storage holds profile names and summaries, archive lists, favorites, settings, pending game IDs and review speeds, estimated accuracy, one ordinary practice game and saved review variations. A game identifier or move sequence can form part of a storage key. Partial and complete engine evaluations are cached in IndexedDB.
- IndexedDB stores monthly game records, including public PGNs, and completed analysis scores. A completed review can be reopened offline if its data is still present.
- The system can evict cached data under storage pressure. Android backup is disabled in the manifest. Switching profiles keeps previous data. Other users of the same unlocked app can see saved profiles and practice.
- The test package can log rendering times, page visibility and review events. Local test screenshots can show names, ratings and positions. Never include real user screenshots or PGNs in a public report without permission.

To erase this installation's local records, use Android Settings → Apps → Knightly Test → Storage → Clear data. This removes all local profiles, saved games, analysis and preferences for that package. It does not change the Chess.com account. Browser deployments keep separate site storage.

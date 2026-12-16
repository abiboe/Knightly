# Architecture

Knightly runs a local HTML application in an Android WebView. There is no Knightly backend.

| Path | Responsibility |
| --- | --- |
| `android/Main.java` | Activity, bundled asset origin, PGN file picker, back navigation and numeric diagnostics |
| `android/build-debug.ps1` | Separate application ID, compilation, packaging, signing and verification |
| `knight/dist/index.html`, `library.css` | Screens, board layers, responsive styles and controls |
| `knight/dist/app.js` | Archive sync, review state, score cache, coaching, board rendering and audio |
| `knight/dist/library.js` | Rating history, list and board views, per-profile favorites, accuracy storage |
| `knight/dist/practice.js` | Legal local moves, engine jobs, grading, hints, undo and variations |
| `knight/dist/reviews.js` | Shared review queue, position searches, prioritization and recovery |
| `knight/dist/sw.js` | Offline asset cache on web origins. The Android host serves assets directly |
| `prepare-engine.cjs` | Reproducible engine asset selection and checksums |

## Data flow

1. Sync shows up to 30 games from the last cached month while requesting the public archive index. An in-place refresh leaves current games visible. Only one monthly network request runs at a time. Newest and current months refresh first. Other months use a seven-day cache. A generation counter prevents stale UI updates after a profile switch.
2. The library creates 30 rows at a time. Board mode renders the final FEN directly using the existing SVG sprite. Rating change uses up to 30 recent rated standard games. Player names and metadata enter the DOM as text.
3. During idle time the app parses the newest supported game and looks for previous scores. This does not start Stockfish. Selecting a game loads the main line with chess.js. Positions are indexed by half-move, with index zero for the initial position.
4. A worker evaluates positions sequentially through the UCI protocol. Quick uses 75 ms per position, Deep uses 450 ms. The first cold worker also compiles the full WebAssembly engine. A completed score array is cached by engine family, budget, starting FEN and moves. Full-engine and old Lite results have separate cache keys.
5. Each update appends newly completed grades and graph points. Existing piece elements slide using CSS transforms. Animated adjacent moves reuse elements, including the rook when castling. Long jumps load the destination directly. Captures are derived from the move prefix. Material is counted on the current board, so promotion changes the lead.
6. A branch starts from the displayed FEN and uses the original prefix for capture history. Review work pauses while the variation is open. A separate variation key stores the branch point, mode, orientation, side, level, moves and remaining continuation. Returning restores the selected move and comparison mode, then resumes any unfinished analysis. Repetition tracking starts at the branch FEN.
7. Both-sides analysis serializes grading and a full-strength search on the practice worker. It displays up to five moves from the principal variation and converts the score to White's perspective. The first hint tap reveals the result. A second tap during calculation attaches a play request to that position's job. Changing position invalidates the job. Regular practice only searches for a hint on request.

## Scores and accuracy

Worker scores are converted to White's perspective. For a White move, loss in centipawns is the score before minus the score after. For Black reverse that difference. A mate is represented by a signed 10,000 centipawn sentinel for comparisons. The displayed mate distance is separate.

| Rule in priority order | Grade |
| --- | --- |
| Move equals Stockfish's first choice | Best move |
| Loss at least 200 | Blunder |
| Loss at least 100 | Mistake |
| Loss at least 50 | Inaccuracy |
| Otherwise | Good move, or Book move for a recognized short opening prefix |

The opening list is intentionally small. It is not a full theory database. Scores are search estimates, so increasing the budget can change a grade.

When the public record has accuracy values, Knightly displays them. For a completed review without supplied accuracy, each first-choice move earns 100. Other moves earn `100 × exp(−max(0, loss) / 250)`. Knightly averages the values for each side separately and rounds to one decimal. A side with no moves shows a dash. This is an independent heuristic. **≈** marks it in history. A completed Deep estimate takes precedence over a Quick estimate there.

## Practice and memory

Full Stockfish 19 uses the single-threaded WebAssembly build. One review worker runs at a time. Consecutive queued games reuse the loaded worker after a UCI new-game reset and readiness check. The worker exits when the queue drains. Board priority, practice and variations can interrupt a review. During play, one practice worker handles grading, replies and hints sequentially. Stale worker responses are ignored.

History jobs share results by game position sequence and analysis speed. The queue maps game IDs to jobs so that re-sorting, filtering and syncing can rebuild rows without losing progress. Only the focused job updates the board. Closing a synced board detaches the viewer and leaves the job running. An imported PGN has no history row and is released when the user leaves.

The queue stores IDs and analysis speeds in local storage. The existing analysis key in IndexedDB holds a checkpoint every eight positions, on pause and when the page becomes hidden. Only a complete set of evaluations can populate accuracy. A cold start restores unfinished work as its archived games load. Android can suspend or terminate a WebView process. Knightly uses no persistent Android service or additional permissions.

- **250–1310** — depth 2 to 7, up to eight variations and a deterministic schedule for choosing lower-ranked lines. The allowed loss grows at lower settings. These values are approximate.
- **1320–3190** — the engine's native UCI_Elo range with UCI_LimitStrength enabled.
- **3200+ · Max** — UCI_LimitStrength disabled, Skill Level 20, two seconds per move. The label denotes the endpoint of the slider, not a guaranteed Elo.
- **Best move** — 550 ms, unrestricted, single variation. Ordinary practice grading checks the position before and after a player's move at depth 7 with a 160 ms time budget per search. A move accepted from the hint is recognized directly.

The initial worker load can take longer than the search budget. Eight recent parsed games and eight score sets stay in memory. IndexedDB holds archive months and completed reviews. See [Privacy](PRIVACY.md) for storage details.

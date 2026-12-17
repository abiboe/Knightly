# Architecture

## Knightly 2.0 at a glance

Knightly runs on the phone. A Java activity hosts the bundled HTML, CSS and JavaScript in an Android WebView. Chess.com supplies public profiles, ratings and completed games. Knightly needs no backend or Chess.com password. Imported games, cached reviews and practice work offline.

```mermaid
flowchart TD
  Android["Android activity · Main.java"] --> UI["WebView · board, library and practice"]
  API["Chess.com public API"] --> Sync["Sync coordinator · conditional requests"]
  Sync --> Core["Action handlers and screen store"]
  UI -->|User actions| Core
  Core -->|Immutable snapshots| UI
  PGN["Local PGN file or pasted moves"] --> UI
  Core <--> Rules["chess.js · parsing and validation worker"]
  Core <--> Queue["reviews.js · review queue"]
  Core <--> Practice["practice.js · play and variations"]
  Queue <--> Engine["Engine adapter"]
  Practice <--> Engine
  Engine --> Web["Browser · WASM"]
  Engine --> JNI["Android · Java and JNI"]
  JNI --> Native["Stockfish 19 · 1–2 ARM64 threads"]
  Engine -->|Review button| Service["ReviewForegroundService"]
  Service --> Native
  Core <--> Repo["Repository · IndexedDB v2 and localStorage"]
```

**Review** queues a game while the player keeps browsing. Stockfish evaluates one position at a time off the UI thread. The history row shows progress, then both players’ accuracy. The app marks completed local estimates with **≈**.

**Practice and variations** share one native engine through a serial executor on Android. Each background position yields the executor before the next search. A player can continue for either side and return to the recorded game. Each reviewed game has one saved variation, independent of the regular practice save.

**Speed and recovery** depend on local state. Knightly displays cached history while syncing, keeps the last completed board ready to reopen and reuses Stockfish. Only pressing Review submits a native background job. Profile sync can collect completed results but cannot start the service.

## Component map

| Path | Responsibility |
| --- | --- |
| `android/Main.java` | Activity, bundled asset origin, PGN file picker, back navigation and numeric diagnostics |
| `android/NativeEngine.java`, `android/native/knightly.cpp` | Typed WebView bridge, AssetManager network validation, JNI and engine callbacks |
| `android/ReviewForegroundService.java` | Explicitly requested jobs, progress notification, cancellation and private result files |
| `knight/dist/engine.js` | Android adapter, browser worker transport and injectable test transport |
| `knight/dist/store.js` | Action handlers, immutable transitions, deep-frozen snapshots and subscriptions |
| `knight/dist/board-renderer.js` | SVG piece reuse, transform transitions and Web Animations |
| `knight/dist/library-view.js`, `practice-view.js` | Render snapshots, collect taps, handle drag and send actions |
| `knight/dist/review-view.js`, `settings-view.js` | Review display, navigation, coaching, settings, file pickers and sound |
| `knight/dist/chess-client.js`, `chess-worker.js`, `rules.js` | Parse imported and archived PGNs, generate legal destinations and validate native recommendations off the UI thread |
| `knight/dist/repository.js`, `sync.js` | Schema migration, backup, conditional requests, retry policy and per-profile month cursor |
| `android/build-debug.ps1` | Separate application ID, compilation, packaging, signing and verification |
| `knight/dist/index.html`, `library.css` | Screens, board layers, responsive styles and controls |
| `knight/dist/app.js` | Connect the store, controllers, views and adapters at startup |
| `knight/dist/history.js` | Profile selection, cached startup, monthly archive coordination and stale-request protection |
| `knight/dist/session.js` | Deduplicate parsing, cancel stale opens, coordinate foreground and background reviews and record timings |
| `knight/dist/comparison.js` | Keep the original cursor while previewing a replacement, run a short continuation search on request and cancel it on exit |
| `knight/dist/sharing.js` | Select the original PGN or build a separate line up to the practice cursor. Route it to Android, browser sharing or a file |
| `knight/dist/library.js` | Derive library rows, filters, favorites and accuracy from stored records |
| `knight/dist/practice.js` | Legal local moves, engine jobs, grading, hints, undo and variations |
| `knight/dist/reviews.js` | Shared review queue, position searches, prioritization and recovery |
| `knight/dist/sw.js` | Offline asset cache on web origins. The Android host serves assets directly |
| `prepare-engine.cjs` | Reproducible engine asset selection and checksums |

## Data flow

1. Sync shows up to 30 games from the last cached month while requesting the public archive index. An in-place refresh leaves current games visible. Only one monthly network request runs at a time. Newest and current months refresh first. Other months use a seven-day cache. A generation counter prevents stale UI updates after a profile switch.
2. The library creates 30 rows at a time. Board mode renders the final FEN directly using the existing SVG sprite. Rating change uses up to 30 recent rated standard games. Player names and metadata enter the DOM as text.
3. As the first rows arrive the app prepares the SVG board and starts parsing the newest supported game. Idle callbacks can prepare three more games. This does not start Stockfish. A tap shares any in-flight parse. For an unparsed standard opening, chess.js checks the first move and renders the resulting position immediately. The complete PGN runs in a worker. The opening screen disables navigation until the full move list is verified. Nonstandard starts wait for the full parse. A request token prevents late replies from reopening a game after Back or a profile change. Positions are indexed by half-move, with zero for the initial position.
4. Quick uses 75 ms per position, Deep uses 450 ms. Native Android searches use Stockfish's C++ API. Browser searches use UCI through a WASM worker. Full 19 results from v1.1 remain readable under the same budget, starting FEN and moves. Lite results use separate cache keys.
5. Each update appends newly completed grades and graph points. Existing piece elements slide using CSS transforms. Animated adjacent moves reuse elements, including the rook when castling. Long jumps load the destination directly. Captures are derived from the move prefix. Material is counted on the current board, so promotion changes the lead.
6. A branch starts from the displayed FEN and uses the original prefix for capture history. A separate variation key stores the branch point, mode, orientation, side, level, moves and remaining continuation. Returning restores the selected move and comparison mode. Repetition tracking starts at the branch FEN.
7. Both-sides analysis serializes grading and a full-strength search on the practice worker. It displays up to five moves from the principal variation and converts the score to White's perspective. The first hint tap reveals the result. A second tap during calculation attaches a play request to that position's job. Changing position invalidates the job. Regular practice only searches for a hint on request.

## Scores and accuracy

Worker scores are converted to White's perspective. For a White move, loss in centipawns is the score before minus the score after. For Black reverse that difference. A mate is represented by a signed 10,000 centipawn sentinel for comparisons. The displayed mate distance is separate.

| Rule in priority order | Grade |
| --- | --- |
| Sound move offers a piece or an exchange on a playable line | Brilliant |
| Recognized early opening with a good evaluation | Book move |
| First choice preserves a significant swing after an opponent’s error | Great move |
| Move equals Stockfish's first choice | Best move |
| Opponent’s move raised expected result by at least 0.10 from below 0.70 to at least 0.70, then the player gave it back to 0.60 or less | Miss |
| Expected result lost at least 0.20, 0.10 or 0.05 | Blunder, Mistake or Inaccuracy respectively |
| Alternative loses at most 0.02 expected result | Excellent move |
| Remaining alternative | Good move |

The opening list is intentionally small. It is not a full theory database. Scores are search estimates, so increasing the budget can change a grade.

For every completed review Knightly calculates a score for each side. It converts side-relative centipawns to an expected result with `E(x) = 1 / (1 + exp(−x / 250))`. First-choice moves earn 100. Other moves earn `100 × exp(−4 × max(0, E(before) − E(after)))`. The mean per side is rounded to one decimal. A side with no moves shows a dash. These constants define Knightly’s own estimate. Unreviewed history rows can show public scores. Completed review shows Knightly’s scores plus any supplied Chess.com figures. Cache entries carry a scoring model version, and a completed Deep score takes precedence over Quick.

## Practice and memory

Android ships two ARM64 libraries built from the Stockfish 19 tag. The bridge picks DotProd where available and otherwise uses NEON. The network is copied from assets into private storage and checked against SHA-256 before the engine loads. A single Java executor owns the native engine. A foreground service accepts only explicit background jobs. It records results in a private file until WebView collects them. A Stop action cancels the queue after the current position. Force-stopping the app or removing the task can end unfinished work.

At search boundaries the executor reads the current activity state and refreshes device readings at most once every two seconds. EnginePolicy chooses two threads while visible or charging. Battery at or below 20%, an unavailable battery reading, Battery Saver, or moderate or higher Android thermal status takes priority and selects one. Background reviews on battery use one. Thermal status is available from API 29. JNI changes the worker pool only when the choice changes. Search budgets and the NNUE network stay the same.

The renderer animates the child SVG so the parent can continue sliding to its square. Forward moves emit a single feedback event through the store. The Android bridge checks visibility and focus, respects system haptic settings and rate limits events. No vibration permission is required.

Web builds use the single-threaded WebAssembly worker. Consecutive reviews reuse it after a new-game reset. Practice and variations pause the browser queue. Web checkpoints are written every eight positions, when hidden and on interruption.

## State boundaries

Each action goes to a registered handler. The store publishes immutable snapshots for the archive, library rows, filters, profile, review, cursor, analysis, and practice screens. Views subscribe and send user actions. Game records contain no DOM nodes. Rendering handles, transient gestures, timers, chess.js instances, and engine queues stay outside the snapshots. The controllers own those resources and publish the results through the store. Tests check that the presentation modules cannot call network, storage or engine APIs directly.

The worker generates legal destinations. The controller checks the position again when applying a move to the live chess.js game. A selection counter discards late results if the board has changed. IndexedDB v2 preserves the original months store and adds preferences and sync metadata. A localStorage mirror keeps synchronous settings compatible with v1.1.

## Strength and analysis budgets

- **250–1310** — depth 2 to 7, up to eight variations and a deterministic schedule for choosing lower-ranked lines. The allowed loss grows at lower settings. These values are approximate.
- **1320–3190** — the engine's native UCI_Elo range with UCI_LimitStrength enabled.
- **3200+ · Max** — UCI_LimitStrength disabled, Skill Level 20, two seconds per move. The label denotes the endpoint of the slider, not a guaranteed Elo.
- **Best move** — 550 ms, unrestricted, single variation. Ordinary practice grading checks the position before and after a player's move at depth 7 with a 160 ms time budget per search. A move accepted from the hint is recognized directly.

The initial worker load can take longer than the search budget. Twelve recent parsed games and twelve score sets stay in memory. IndexedDB holds archive months and completed reviews. See [Privacy](PRIVACY.md) for storage details.

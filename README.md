# Knightly for Android

The original signed release is `android/Knightly-1.1.apk` (app.knightly.av.review). The edited app is `android/Knightly-Test.apk` (app.knightly.av.review.debug). It has a separate local profile store. Keep the original installed. The handoff did not include its private release key.

## Play Stockfish

Choose **Play Stockfish** on the home screen, select White, Black or Random and drag **Opponent strength** between 250 and 3200 in steps of 10. You can adjust it during play. Changes apply to the next engine search, and the setting is saved with your game. Android Back dismisses a setup or promotion dialog first.

The numbers are practice targets. Stockfish 19 Lite supports UCI Elo targets from 1320 to 3190. Lower settings use short searches and occasionally pick a lower-ranked move from up to eight engine lines, with more leeway for errors as you lower the slider. These estimates have no calibration against Chess.com ratings. At 3200 the engine plays without a strength limit on a 750 ms search budget.

No profile or internet connection is required. Tap a piece and its destination or drag it. Dots and rings show legal moves and captures. Choose the piece when promoting.

On your turn, **Best move** runs a separate full-strength search with a short time budget. A green arrow shows the engine suggestion. Use **Play** to accept, **Hide hint** to dismiss, or make any other legal move. This is a practice aid for this local game only. A short engine search can miss tactics.

**Undo** takes back your latest turn, including the engine response if it has already moved. **My games** leaves the practice game saved locally. **Resume Stockfish game** returns to it. One practice game is saved on the device. Starting another replaces it. **Review game** analyzes the moves played so far without overwriting the saved game.

## Reviewing a game

**Best move** below the board shows the side to move and Stockfish’s recommendation for the current position. Tap it to hide or restore the arrow as you step through the game. Green shows the usual recommendation. Red shows how the opponent could respond to an error. **Show … on board** is a separate comparison with the previous move.

1. In **Knightly Test**, enter a public Chess.com username. No password is needed. **Switch** lists saved profiles. Enter another username and choose **Add profile** to keep both.
2. Open a completed standard game. Quick starts immediately and Deep searches longer. The score is from White’s perspective. A negative number favors Black. **M** indicates a forced mate found by the engine.
3. Select **My errors** to step through inaccuracies (?!), mistakes (?) and blunders (??) by the selected player. In an imported PGN, **Next error** covers both sides. The board badge marks the played move. A red arrow shows Stockfish’s recommended reply, which may differ from what the opponent actually played. A dashed line shows the resulting attack on a king in check. Labels use approximate changes in engine score.
4. Tap **Show … on board** to see the position before the move and an arrow for the suggestion. **Back to the game** restores the actual move. The tip uses legal moves and the engine reply. Some positions have only a general reminder.
5. The library refreshes when launched and when brought back to the foreground after a minute. **Refresh** checks immediately. Older months are cached for up to a week between checks. Offline availability depends on local WebView storage. Keep the review open until it completes to cache its analysis for that speed.
6. The speaker control mutes or restores the original synthesized move, capture, castling, check and mate sounds. Knightly remembers that setting. The profile uses the account's public details and ratings with a knight badge when an avatar isn't available.
7. Set piece motion beside **Flip**. Slow takes 420 ms, Medium 280 ms and Fast 150 ms. Off disables movement. The system reduced-motion preference also disables transitions. Use the arrows or play button to follow individual moves. Jumping straight to a distant move loads that position directly.

## Timing

The most recent eight parsed games and eight sets of scores are kept in memory. Completed reviews also use IndexedDB. The library prepares the latest game and checks for saved scores during idle time. Quick and Deep have separate scores. The 32 ms target concerns opening a warm review. Fresh game downloads, full engine analysis and the piece slide have different durations.

The debug APK emits numeric KnightlyTiming entries for a game tap. The four values indicate whether scores were immediately available (1 or 0), handler duration, time to the next animation frame callback, and time to a task scheduled from that callback. Times are in milliseconds from the click handler. The final value approximates a rendering opportunity and does not measure display hardware latency. No game content or user identifiers appear in these entries.

For an animation check, start the test activity with the boolean intent extra `measure` set to true. KnightlyMotion reports the chosen duration and number of distinct rendered positions sampled on animation callbacks for the first three piece slides. Normal launches skip this measurement.

## Local development

The web source is in `knight/dist`. The WebView uses appassets.androidplatform.net and serves these files locally. Stockfish 19 Lite runs in a dedicated WebAssembly worker. See the in-app footer for the engine source, GPL, chess.js and piece credits.

Use Node 24 and run `npm ci --ignore-scripts` in this directory. Set CHROME_BIN to a local Chromium or Chrome executable if the matching Playwright browser is absent. Run `npm test` for synthetic archive, profile, offline, coaching, replay and actual engine tests. Set KNIGHTLY_PLAYER to a public username for the optional live archive test. It expects a nonempty standard game history.

For a test build, use PowerShell with JDK 21 on PATH and ANDROID_HOME pointing at the existing SDK. Run `./android/build-debug.ps1` with the installed Android debug keystore. Defaults use build tools 37.0.0 and platform android-37.0. The original Linux script and Setup-Knightly.cmd are release handoff files, not the local test build.

The test APK is locally signed. Any future release under the original package ID needs the original signing key. Do not embed keys or private user history in the handoff.

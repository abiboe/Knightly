# Knightly 2.0 verification

Tested on 16 December 2026. The same signing key and application ID were used for the update from 1.1. The launcher now shows **Knightly** and uses an adaptive knight icon.

## 2.0 architecture and performance checks

### Installed build 5

Android reported version 2.0, code 5. The installed package matched the signed build and the clean rebuild. The launcher retained the original app data. The activity launched cold in 367 ms.

| Realme test | Board after tap | Full navigation after tap |
| --- | ---: | ---: |
| First history game after launch, scores prepared | 57.4 ms | 57.4 ms |
| Unparsed 36-move game, review stored on disk | 29.4 ms | 70.6 ms |
| Unparsed 25-move game, no prior review | 40.2 ms | 47.0 ms |

The 50-position foreground analysis completed in 3.92 seconds. No foreground service ran for that player-row tap. The app showed 1,265 games, 19 months and the option to resume practice. A 280 ms slide produced 16–18 sampled positions.

On move 9…Qxe4, Best displayed 9…Qe6. Explain provided a selectable Stockfish continuation. After stepping into that line, Resume restored 9…Qxe4, its blunder badge, the +2.27 score and the red Re1 arrow. Back to review worked from the top of a variation. Share opened Android's system chooser and the test dismissed it without selecting a recipient.

### Development results

Build 4 separated the library, practice and review views, moved PGN imports and target generation into the chess worker, and added first-position and full-navigation measurements. A clean native and APK rebuild matched the installed digest `7fef4b2aa83d69435fb7a15f4f815145fc9ed1bb428cf107fc9b75671b5375b3`.

On the Realme, a 36-move game outside the preload window showed its opening position at 26.4 ms and its full navigation at 65.7 ms. A top-row open with scores prepared took 40.8 ms. Three adjacent slides at 280 ms had 16–18 sampled positions. The Android activity took 323 ms to start cold. Opening a game is measured from a tap inside the library.

Build 5 added sharing, the sticky return button, and inline comparisons. The browser test opens three unparsed 66-ply games after a fresh load. Measured opening positions took 16.8, 18.4 and 23.3 ms. The paired move lists took 39.2, 36.4 and 55.2 ms. Leaving while the worker was parsing did not reopen the game. The test played a recommended alternative, followed a continuation, resumed the original blunder, and reopened an indented move. A mock share target received the correct game, practice and variation PGNs. No messages were sent.

The build 5 Android package and its independent build from a clean source export both had SHA-256 `937db7ce15e427c1410de1a93140bcda28fca916459ef8b45b392dbc5b77db05`. All 33 bundled assets and native binaries matched. Signatures verified with the original debug key.

The live archive test on the refactored app loaded 1,265 games across 19 months, reloaded incrementally and recovered the entire history offline. During a later run with the sharing changes the browser reported a cross-origin failure. Two independent archive status checks timed out without receiving response headers. The local test suite uses a synthetic archive and does not depend on Chess.com availability.

The endpoint subsequently returned HTTP 200. The final build 5 Chromium run passed. The first history row appeared in 1.57 seconds from an empty library, all 1,265 games loaded in 15.18 seconds, the incremental refresh requested just one month and offline replay retained all 19 months. Over a 3.5 second replay during analysis the 95th percentile frame interval was 16.8 ms, with no interval above 50 ms.

These values are observations of the app's post-frame task. Performance varies with workload and device. The full review runs independently. See [timing categories](BUILD.md).

## Earlier 2.0 build 3

The installed APK, the original signed APK and a second build from a clean source export had the same SHA-256 digest.

```text
2473b8707a37f39a02f915522cd305d17aed0601aefca980f5ccd0ae588a1cec
```

The second build compiled the ARM64 NEON and DotProd libraries from the pinned Stockfish source and the adapter, using the same NDK and signing key. Both libraries matched their original hashes. Android signature verification passed for v2 and v3. A build with another key will have a different digest.

## Realme checks

- The in-place update kept the public history and the option to resume the existing practice game. Android reported one Knightly launcher entry. Cold activity launch took 472 ms.
- A foreground review analyzed 64 positions. Two taps on Best move entered a variation with 1…c5. The board showed the new position, evaluation, proposed continuation and legal knight destinations. Returning to history showed both accuracy estimates.
- Opening the library left the native review service idle. A separate manual check is required to verify minimizing during a user-started review and stopping it from the notification.
- Seven cached opens took 18.5–50.2 ms from the handler start to the task after the first animation frame callback. The median was 21.4 ms. One uncached sample took 92.4 ms. These observations do not establish an upper bound or measure physical display latency.

## Browser and local tests

- A live public profile sync loaded 1,265 games over 19 months in 15.1 seconds. The first game appeared in 4.0 seconds. A second sync requested one monthly archive. Simulated offline reload restored all months.
- In Chromium, the next frame callback for 30 cached opens had a median of 16.4 ms and a 95th percentile of 18.0 ms. A 280 ms piece slide had 16 distinct sampled positions.
- Browser play, hint, undo, both colors, dragging, promotion, checkmate, review, variations, queue recovery and score replacement passed with full Stockfish 19 WebAssembly.
- Local tests exercised the version 1 data upgrade, JSON restore, conditional requests, profile cursors and simulated native callbacks. The mock tests distinguish a new user request from reattaching to an existing job and test cancellation.

## Repeat the background check

Open history and tap **Review** on a long game. Press Home while the percentage is rising. Wait for completion, reopen Knightly and verify the two accuracy estimates. Repeat with a second game and use **Stop reviews** while analysis is running. Check the logs described in [Build and test](BUILD.md) for one start per tap and no new start on return.

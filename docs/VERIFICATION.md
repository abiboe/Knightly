# Knightly 2.0 verification

Tested on 16 December 2026. The same signing key and application ID were used for the update from 1.1. The launcher now shows **Knightly** and uses an adaptive knight icon.

## Android build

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

# Knightly 2.0

[![Download APK](docs/images/download-apk.svg)](https://github.com/abiboe/Knightly/releases/download/v2.0.11/Knightly-2.0.11.apk)

Android 8.0+ · ARM64 · [Release notes](https://github.com/abiboe/Knightly/releases/tag/v2.0.11)

**Review a finished chess game, try a better move, and play out the alternative against Stockfish 19.**

Developed by [@abiboe](https://github.com/abiboe) · ARM64 Android 8+ with a modern WebView · GPLv3

<p>
  <img src="docs/images/history.png" alt="Sample profile with rating trends, scores and review actions" width="30%" valign="top">
  <img src="docs/images/review.png" alt="A blunder, the reply on the board and the evaluation history" width="30%" valign="top">
  <img src="docs/images/practice.png" alt="Practice with an on-board suggestion and a Play button" width="30%" valign="top">
</p>

The screenshots use a fictional profile and local practice positions.

## Try it in a minute

1. Open **Offline PGN review** at the top of the Knightly home screen, paste the game below and tap **Review PGN**. To play through your own ideas from the starting position, open **Analysis**.
2. Step to **g4**. The red arrow shows Black's mating reply. Tap **Try … instead** to see a better move for White before g4.
3. Tap **Best move** and tap the same button again when it says **Play**. The variation starts with the recommended move. Make moves for both sides, or choose **Vs Stockfish** for automatic replies.
4. Tap **Resume review** below the board or **Back to review** at the top. **Resume variation** reopens the saved line at its starting position in review.

```pgn
[White "White"]
[Black "Black"]
[Result "0-1"]

1. f3 e5 2. g4 Qh4# 0-1
```

## Features

- **Set Up Position** — In Analysis, arrange pieces on the board or paste a FEN. Choose the side to move and use **Best move** to try Stockfish’s suggestion.
- **Guided review** — Explain, compare the best alternative on the board, follow a possible continuation and resume the exact recorded move. Swipe across the move grades, then tap a grade to replay its matching moves.
- **Sharing** — Share the recorded PGN, a practice game or your current variation using the Android or browser share sheet.

- **History** — Sync completed public Chess.com games by username, save multiple profiles, filter by format, favorite games and switch between compact rows and board previews.
- **Review** — Tap **Review** in game history for on-device Stockfish analysis. The button shows progress and then each player’s accuracy. Tap the scores to revisit the game in Knightly.
- **Practice** — Choose a side and strength before starting. Request a hint, undo your last turn or review the practice game.
- **Variations** — Try any legal move from review. Inspect the evaluation, follow Stockfish's suggested continuation and step through your own line.
- **On-device engine** — Full Stockfish 19 uses one or two native search threads on Android depending on battery, heat and activity. The browser uses a WebAssembly worker. No cloud engine or Chess.com password is required. The app has no connection to live play.

## Build from source

With Node 24 and a Chromium browser available, run these commands in the project root.

```sh
npm ci --ignore-scripts
npm run engine
npm test
```

The engine preparation command verifies the pinned worker and WebAssembly file, then copies them into the web assets. The larger Stockfish dependency downloads at development time. For the Android version, use PowerShell 7 to run android/prepare-native.ps1 and android/build-debug.ps1. The APK ships the native ARM64 libraries and neural network. See [Build and test](docs/BUILD.md) for browser setup, Android SDK versions, signing, installation and troubleshooting.

## Documentation

| Guide | What it covers |
| --- | --- |
| [Player guide](docs/PLAYING.md) | Profiles, history, ratings, controls, evaluations and variations |
| [Build and test](docs/BUILD.md) | Windows Android build, browser tests, USB installation and verification |
| [2.0 verification](docs/VERIFICATION.md) | Realme update, measured timings, native build checks and browser test results |
| [Architecture](docs/ARCHITECTURE.md) | File map, analysis model, accuracy calculation and caching |
| [Privacy](docs/PRIVACY.md) | Network access, offline operation, local data and deletion |
| [Contributing](CONTRIBUTING.md) | Reproducing problems, making changes and checking a pull request |
| [Third-party components](THIRD_PARTY.md) | Engine source, dependencies, artwork and attribution |

## Scope and license

Knightly is an independent project for standard chess. It has no affiliation with Chess.com. The public archive can differ from the history shown in a signed-in account. **≈** indicates a Knightly estimate. Engine recommendations and grades can change with search time and hardware.

Knightly's own code uses the [GNU General Public License version 3](LICENSE). Third-party components retain their [own terms and credits](THIRD_PARTY.md).

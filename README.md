# Knightly

**Review a finished chess game, try a better move, and play out the alternative against Stockfish 19.**

Developed by [@abiboe](https://github.com/abiboe) · Android 8+ with a modern WebView · GPLv3

<p>
  <img src="docs/images/history.png" alt="Sample profile with rating trends, scores and review actions" width="30%" valign="top">
  <img src="docs/images/review.png" alt="A blunder, the reply on the board and the evaluation history" width="30%" valign="top">
  <img src="docs/images/practice.png" alt="Practice with an on-board suggestion and a Play button" width="30%" valign="top">
</p>

The screenshots use a fictional profile and local practice positions.

## Try it in a minute

1. Install a [local Android build](docs/BUILD.md) and open **Knightly Test**. For an offline example, expand **Offline PGN review** and paste the game below.
2. Step to **g4**. The red arrow shows Black's mating reply. Tap **Try … instead** to see a better move for White before g4.
3. Tap **Best move** and tap the same button again when it says **Play**. The variation starts with the recommended move. Make moves for both sides, or choose **Vs Stockfish** for automatic replies.
4. Choose **Back to review** to return to the recorded game. **Resume variation** reopens the saved line at its starting position in review.

```pgn
[White "White"]
[Black "Black"]
[Result "0-1"]

1. f3 e5 2. g4 Qh4# 0-1
```

## Features

- **History** — Sync completed public Chess.com games by username, save multiple profiles, filter by format, favorite games and switch between compact rows and board previews.
- **Review** — Tap the blue button to analyze in the background. Queue several games and watch the progress turn into accuracy for both sides. Tap a player's name to open the board and compare moves.
- **Practice** — Choose a side and strength before starting. Request a hint, undo your last turn or review the practice game.
- **Variations** — Try any legal move from review. Inspect the evaluation, follow Stockfish's suggested continuation and step through your own line.
- **On-device engine** — Full Stockfish 19 in a single-threaded WebAssembly worker. No cloud engine or Chess.com password is required. The app has no connection to live play.

## Build from source

With Node 24 and a Chromium browser available, run these commands in the project root.

```sh
npm ci --ignore-scripts
npm run engine
npm test
```

The engine preparation command verifies the pinned worker and WebAssembly file, then copies them into the web assets. The larger Stockfish dependency downloads at development time. It is included in the APK for offline use. See [Build and test](docs/BUILD.md) for browser setup, Android SDK versions, signing, installation and troubleshooting.

## Documentation

| Guide | What it covers |
| --- | --- |
| [Player guide](docs/PLAYING.md) | Profiles, history, ratings, controls, evaluations and variations |
| [Build and test](docs/BUILD.md) | Windows Android build, browser tests, USB installation and verification |
| [Architecture](docs/ARCHITECTURE.md) | File map, analysis model, accuracy calculation and caching |
| [Privacy](docs/PRIVACY.md) | Network access, offline operation, local data and deletion |
| [Contributing](CONTRIBUTING.md) | Reproducing problems, making changes and checking a pull request |
| [Third-party components](THIRD_PARTY.md) | Engine source, dependencies, artwork and attribution |

## Scope and license

Knightly is an independent project for standard chess. It has no affiliation with Chess.com. The public archive can differ from the history shown in a signed-in account. **≈** indicates a Knightly estimate. Engine recommendations and grades can change with search time and hardware.

Knightly's own code uses the [GNU General Public License version 3](LICENSE). Third-party components retain their [own terms and credits](THIRD_PARTY.md).

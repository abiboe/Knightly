# Credits and third-party components

**Knightly** was developed by [@abiboe](https://github.com/abiboe). The original application code uses [GPL version 3](LICENSE). The following projects retain their own notices.

| Component | Source and use | License or terms |
| --- | --- | --- |
| Stockfish 19 / Stockfish.js 19.0.2 | [Stockfish.js source](https://github.com/nmrugg/stockfish.js/tree/v19.0.2), [npm package](https://www.npmjs.com/package/stockfish/v/19.0.2), [Stockfish](https://github.com/official-stockfish/Stockfish). Full single-threaded worker and WebAssembly copied unmodified at build time | [GPLv3](knight/dist/gpl.txt). Stockfish developers and Stockfish.js contributors. Stockfish.js header credits Chess.com, LLC |
| chess.js | [Upstream](https://github.com/jhlywa/chess.js). Chess rules, notation, move legality and PGN parsing. Runtime file in `knight/dist/chess.js` | [BSD 2-Clause notice](knight/dist/chess.txt), Jeff Hlywa |
| Standard chess pieces | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:SVG_chess_pieces/Standard), Cburnett and Rfc1394. Modified by shaack for [cm-chessboard](https://github.com/shaack/cm-chessboard). Source and notices in [standard.svg](knight/dist/standard.svg) | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) for the piece artwork |
| Public Chess.com data | [Published Data API](https://www.chess.com/news/view/published-data-api). Public player information and completed games fetched at runtime | Separate service. Public profile names and game records are not shipped as sample data |

The Android app displays engine, library and artwork credits in its footer. The documentation images use the same piece artwork. Development dependencies and integrity hashes are listed in [package-lock.json](package-lock.json).

## Full engine files

The npm package contains multiple engine builds. Only these two files are selected by [prepare-engine.cjs](prepare-engine.cjs).

| File under the package's bin directory | SHA-256 |
| --- | --- |
| `stockfish-19-single.js` | `e0e7d840d43fdd3070ff90390573dc75f89ff36798ac94b9daf1e5a83343fd08` |
| `stockfish-19-single.wasm` | `991bede2f253ebb08ff01fcc48270f4b9c8e66b12d5bd5f8d6f52eb3e3b3a740` |

For a release, preserve component notices, the exact source revision and corresponding build inputs. The debug build instructions describe how Knightly packages the upstream files. See the upstream project for the engine compiler, network and build instructions.

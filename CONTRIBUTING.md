# Contributing to Knightly

Start with the [build guide](docs/BUILD.md) and [architecture notes](docs/ARCHITECTURE.md). Changes to the Android package and changes to the local web application share the same repository.

1. Reproduce the issue with a short, legal PGN or a synthetic archive response. Describe the expected position, side to move, device or browser and relevant settings.
2. Create a focused branch. Keep profile and PGN data out of source control. Use the supplied icons or original assets with clear rights and attribution.
3. Add a focused regression in `check.cjs` for calculations, fixtures and cached state. Use `test-review.cjs` for actual worker, navigation and touch behavior. Avoid checking for a particular opening suggestion unless the move is forced.
4. Run `npm test` and `git diff --check`. If the interface changes, check a narrow phone viewport, both colors, flip, reduced motion and keyboard focus. For Android changes, build the test APK and describe device checks separately.
5. For changes to web assets update the offline cache version and file list in `sw.js`. For an engine upgrade pin the exact npm version, inspect the upstream release and license, verify both file hashes, update the preparation script, and separate incompatible score caches.
6. Open a pull request with the motivation, test evidence and any remaining limitations. Include screenshots only from fictional fixtures.

Do not commit private keys, local configuration, APKs, generated WebAssembly, real account screenshots or downloaded archives. Report security concerns privately to the repository owner rather than attaching sensitive details to an issue.

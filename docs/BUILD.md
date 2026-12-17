# Build, test and install Knightly

## 1. Prepare a checkout

Use Git, Node.js 24 with npm and a Chromium browser. Run commands from the project root. The repository contains source and a lockfile. The first installation needs an internet connection. Allow space for the engine package, the 99 MB WebAssembly module and Android build outputs.

```sh
git clone https://github.com/abiboe/Knightly.git
cd Knightly
npm ci --ignore-scripts
npm run engine
```

The engine script reads two files from the pinned npm package and verifies their SHA-256 hashes before copying them to `knight/dist`. If a checksum fails, check the dependency version and lockfile. Do not substitute the Lite worker or rename a different engine to bypass verification.

## 2. Run tests

`npm test` prepares the engine automatically. It runs synthetic tests in jsdom and then opens Chromium through Playwright. If you have a compatible Chromium executable, point CHROME_BIN to it. Alternatively, install the browser for the pinned Playwright version.

```sh
npx playwright-core install chromium
npm test
```

PowerShell example for an existing Chrome installation and an optional real archive check. Replace the example username with a public profile that has at least one completed standard game.

```powershell
$env:CHROME_BIN = "$env:ProgramFiles\Google\Chrome\Application\chrome.exe"
$env:KNIGHTLY_PLAYER = "your-public-username"
$env:KNIGHTLY_SCREENSHOTS = "1"
npm test
Remove-Item Env:KNIGHTLY_PLAYER
Remove-Item Env:KNIGHTLY_SCREENSHOTS
```

The browser test serves only the app assets on a temporary loopback port and closes it on exit. Without KNIGHTLY_PLAYER it needs no Chess.com requests. A live run can generate many requests for a long history. The first request downloads each available month, then a reload exercises incremental sync and a simulated offline reload checks the cache. Screenshots go in the ignored `evidence/` directory. Inspect them before sharing.

| Check | What success means |
| --- | --- |
| `node check.cjs` after engine preparation | Synthetic archive recovery, scores, grade cutoffs, profiles and cached data behave as expected |
| `npm test` | Full engine identifies itself in a real worker. Practice, hint, move grading, branching, undo, capture, replay, promotion, mate and animation checks pass |
| Live archive run | All expected months are present, offline replay works, scores replace Review, and repeated cached opens stay below the diagnostic threshold |
| Android smoke test | The installed WebView can use native Stockfish, accept touch input, store game data and return from a variation |

The desktop suite cannot prove device memory use, Android frame delivery, speaker output or USB installation.

## 3. Build on Windows

Use PowerShell 7, JDK 21 on PATH, Android SDK Platform-Tools, Build-Tools 37.0.0 and the platform directory `platforms/android-37.0` with android.jar. The manifest targets API 35 and requires API 26 or later. Use an ARM64 phone with a current Android System WebView. The browser test suite uses WebAssembly. Android uses JNI. Use `-Platform` and `-BuildTools` for other installed SDK directory names.

The build uses an existing Android debug keystore. If Android Studio has not created one yet, generate one **only if absent**. The well-known Android debug password below is for local testing only.

```powershell
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$keystore = "$HOME\.android\debug.keystore"
if (!(Test-Path $keystore)) {
    New-Item -ItemType Directory -Force "$HOME\.android" | Out-Null
    keytool -genkeypair -keystore $keystore -storepass android -keypass android -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Android Debug,O=Android,C=US"
}
npm run engine
.\android\prepare-native.ps1
.\android\build-debug.ps1 -Sdk $env:ANDROID_HOME
Get-FileHash .\android\Knightly-2.0.apk -Algorithm SHA256
```

Native preparation verifies the Stockfish 19 source archive, the matching NNUE network and Windows NDK r27d under evidence/v2. Allow about 4 GB of build space. To supply an existing NDK use -Ndk with prepare-native.ps1. The native compiler produces NEON and DotProd libraries. The APK build compiles Java, converts classes to DEX, packages the local UI, both libraries and the network, and verifies the signed APK. Intermediate files are created under `android/build/`. The APK is `android/Knightly-2.0.apk`. The launcher name is **Knightly**. Its package **app.knightly.av.review.debug** updates Knightly Test 1.1 in place with the same signing key. The earlier release package **app.knightly.av.review** is a separate installation. The original release key is not in this repository.

## 4. Test on your Android phone

Unlock the phone, connect it by USB and accept the debugging prompt for the intended computer. Check the device list before installing. Approve any on-device installation prompt.

```powershell
$adb = "$env:ANDROID_HOME\platform-tools\adb.exe"
& $adb devices -l
& $adb -d install -r .\android\Knightly-2.0.apk
& $adb -d shell 'sha256sum $(pm path app.knightly.av.review.debug | cut -d: -f2)'
& $adb -d shell am start -W -n app.knightly.av.review.debug/app.knightly.av.review.Main --ez measure true
```

Compare the installed SHA-256 with the build hash. Check the example in the [README](../README.md), tap and drag pieces, check the star, return from a variation, switch profiles and reopen after going offline. Check captures, material, animation speed and mute. Review and practice a few moves at Max before checking memory.

```powershell
& $adb -d shell dumpsys meminfo app.knightly.av.review.debug
& $adb -d logcat -d -s KnightlyTiming:D
& $adb -d logcat -d -s KnightlyEngine:I KnightlyReview:I
```

The memory command reports the app process. A separate WebView renderer can hold substantial additional memory. Each KnightlyTiming line contains a category and three elapsed times measured from the start of the click handler. The times record completion of the rendering code, the next animation frame callback and the task posted from that callback. They estimate app responsiveness. They cannot measure physical screen latency. KnightlyMotion prints the chosen duration and distinct sampled positions for up to three slides when measurement is enabled.

| Category | Measurement |
| --- | --- |
| 0 | First board without an in-memory analysis hit. May already have a parsed PGN. |
| 1 | Opening a game with scores in memory. The first tap after launch can also be a hit. |
| 2 | All moves available for navigation after a separate opening position. Always paired with 0 for that tap. |

For an unparsed test open a game outside the first four history entries after restarting the app. Record both 0 and 2, then measure the top game separately on a fresh launch. A completed Stockfish review takes longer and has its own progress indicator.

## Endurance and power checks

Run `npm run endurance` for a local full Stockfish 19 WASM run in Chromium. It uses 20 deterministic synthetic games of 50 positions each. This validates the workload independently of Android. The standard `npm test` suite uses a mock for the long loop and runs the real single-thread engine at fixed depth for its PV checks.

The Android policy test needs a JDK. Run it from the project root.

```powershell
javac --release 8 -d android/build/policy android/EnginePolicy.java tests/EnginePolicyTest.java
java -cp android/build/policy app.knightly.av.review.EnginePolicyTest
```

For a physical test, finish any active reviews and exit Knightly. With the debug build installed, open the dedicated test screen. Start sampling in another terminal, then tap **Run 20 games** once. Keep the test visible. **Stop test** ends the run. Back exits this page. Ordinary launches use the normal library.

```powershell
adb -d shell am start -W -n app.knightly.av.review.debug/app.knightly.av.review.Main --ez thermal true
.\tests\sample-device.ps1
```

The test resets the engine once per game and searches each position at the Quick budget through the native foreground adapter. It never loads the library or starts the review service. The device test stops on loss of foreground or severe thermal status. Each **Bench game** line reports game number, position count, milliseconds and the sum of the last reported node counts for those positions. Compare multiple runs on the same device. Position complexity affects throughput. A clock reading alone cannot establish throttling. USB power also prevents a valid estimate of unplugged drain. For battery measurements use a separate unplugged run with the same screen brightness, starting charge and workload, and compare an idle interval of equal length.

For Android share checks launch with `--ez measure true`, open a synced game and tap Share. Inspect the chooser, dismiss it and run `adb -d logcat -d -s KnightlyShare:D`. Expect `complete=true link=true` for synced games with a valid URL. Repeat for a variation and local practice. Practice has no game URL. This checks the outgoing text before any receiving app processes it.

## Troubleshooting

- **Missing engine or unexpected checksum** — run a clean npm install from the lockfile and prepare the engine. For Android run prepare-native.ps1 and check the two libknightly libraries and nn-1a298aa575a0.nnue. The stockfish-19-single files are for web builds only.
- **Engine unavailable** — ensure the phone supports ARM64, check available storage for the network and inspect KnightlyEngine logs. Test the same PGN in Chromium to isolate Android behavior.
- **Signature mismatch** — sign the update with the same debug keystore used for the installed test app. Uninstalling or clearing storage loses local data.
- **Sync interrupted** — check the public username, network access and any partial-history message. Timeouts and server errors can receive up to two retries with exponential backoff. After rate limiting, wait before refreshing. A cached month may be older than the public archive.
- **Motion missing** — check the in-app animation speed and the device's reduced-motion setting. A jump across several moves intentionally loads the position directly.

# In-app VivaScore face scan (`src/vendor/viva-scan/`)

The face scan runs inside Peoples on peopleshealth.app, using VivaScore's `<viva-scan>` web component from
the **Health Scan for Web Embedded pack 1.0.0** (developer.vivascore.ai, sign-in required). VivaScore
whitelisted our domains on 10 Dec 2026.

## Files in the app

| In Base44 (`src/vendor/viva-scan/`) | What | In this repo |
|---|---|---|
| `sw.js` | Service worker (hand-written, Peoples) | yes |
| `scan.html.txt`, `scan.js.txt`, `scan.css.txt` | Peoples scan screen (hand-written) | yes, as `scan.html`, `scan.js`, `scan.css` |
| `viva-scan.js.txt`, `wmea/**.txt`, `version.json.txt`, `THIRD-PARTY-NOTICES.md.txt` | VivaScore's `dist/`, copied unchanged | **no**: VivaScore's licensed files; get them from the pack and check them against its `dist/MANIFEST.sha256` |

The extra `.txt` stops the build from changing the files. In the editor, line endings are stored as LF; ten VivaScore
files (`wmea/app.css`, `wmea/language/*.json`) use CRLF in the pack, so their content matches the manifest once line endings are ignored.

## How it works

1. `VivaScoreStep` asks the `vivascore` function for a scan session. The function also returns the one-time scan request (`r`)
   and `sessionId`; the API key and secret stay on the server.
2. Base44 serves only built files, under `/static/` with hashed names, and can't send custom headers. So `VivaScoreStep`
   imports every file here with `?url`, registers `sw.js` with scope `<static>/viva/` and a map from each original name to its
   built URL, and waits until the worker is active.
3. The worker serves `viva/scan.html`, `viva/viva-scan.js`, `viva/wmea/...` under their original names, with
   `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`. That makes the scan screen
   cross-origin isolated, which the camera engine (threaded WebAssembly) needs. Nothing outside `viva/` is touched.
4. The scan request goes over in `sessionStorage` (this tab only, removed when the scan starts). The scan screen mounts
   `<viva-scan completion-mode="event">` and handles every outcome in the pack's table. On success it sets the same
   `healthScanPending` keys as `/health-scan/return` and goes back to `/scan`, where the server reads and saves the readings.
5. If anything fails on a device (no service worker, not isolated, registration error), the member goes to VivaScore's own
   hosted page instead: the flow used before this change.

Tested on 10 Dec in a Vite 5 build with headless Chrome: the scan screen was cross-origin isolated, `<viva-scan>` loaded
through the worker, and a dummy request ended on the "not completed" screen.

`sw.js` is kept above 4 KB on purpose: smaller files are inlined by the build, and a service worker must be a real file.

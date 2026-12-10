# EMBEDDED-SCAN-FILES-2: move the in-app scan files into src (placeholders only)

Base44 hosting doesn't serve files from `public/` (they answer 401 on peopleshealth.app), so the in-app scan files have to be part of the app's build instead. Claude has tested this layout with a Vite build: the files are copied unchanged into `/static/`, and a small service worker serves them to the scan screen.

Please do exactly this and nothing else:

1. **Delete the folder `public/vendor/viva-scan/`** (all 26 files Claude added yesterday). Keep `public/manifest.json`.
2. **Create these 26 files under `src/vendor/viva-scan/`, each containing just the single word `placeholder`.** Claude pastes the real contents by hand and checks them against VivaScore's checksums. Keep the names exactly as written, including the extra `.txt` on all but `sw.js`. That extension stops the build from changing the files.
- src/vendor/viva-scan/scan.html.txt
- src/vendor/viva-scan/scan.js.txt
- src/vendor/viva-scan/scan.css.txt
- src/vendor/viva-scan/THIRD-PARTY-NOTICES.md.txt
- src/vendor/viva-scan/version.json.txt
- src/vendor/viva-scan/viva-scan.js.txt
- src/vendor/viva-scan/wmea/app.css.txt
- src/vendor/viva-scan/wmea/app.mjs.txt
- src/vendor/viva-scan/wmea/assets/decompress.json.txt
- src/vendor/viva-scan/wmea/assets/extraction/extraction_lib_0.1.0-beta.24_js.json.txt
- src/vendor/viva-scan/wmea/assets/extraction/extraction_lib_0.1.0-beta.24_wasm.json.txt
- src/vendor/viva-scan/wmea/assets/models/blazeface_0.1.0-beta.24_onnx.json.txt
- src/vendor/viva-scan/wmea/assets/models/facemesh_0.1.0-beta.24_onnx.json.txt
- src/vendor/viva-scan/wmea/assets/models/ort_wasm_simd_threaded_wasm.json.txt
- src/vendor/viva-scan/wmea/language/strings.de.json.txt
- src/vendor/viva-scan/wmea/language/strings.en.json.txt
- src/vendor/viva-scan/wmea/language/strings.es.json.txt
- src/vendor/viva-scan/wmea/language/strings.fr.json.txt
- src/vendor/viva-scan/wmea/language/strings.it.json.txt
- src/vendor/viva-scan/wmea/language/strings.ja.json.txt
- src/vendor/viva-scan/wmea/language/strings.pt-BR.json.txt
- src/vendor/viva-scan/wmea/language/strings.pt.json.txt
- src/vendor/viva-scan/wmea/language/strings.zh.json.txt
- src/vendor/viva-scan/wmea/lib/index.mjs.txt
- src/vendor/viva-scan/wmea/stylex.css.txt
- src/vendor/viva-scan/sw.js

Do not write any real content into them and do not import or reference them anywhere. Claude will update `src/components/health/VivaScoreStep.jsx` to import them himself; it is one of the 4 VivaScore files you must not touch. Don't change any other file, AppSwitch values or records, and don't touch `base44/functions/vivascore/entry.ts`, `src/components/health/VivaScoreStep.jsx`, `src/pages/HealthScanReturn.jsx` or `src/components/health/scanStrings.js`. If the build shows an error about the placeholders while they're empty, that's expected: just report it, don't fix it.

Reply with what you deleted and created.

# EMBEDDED-SCAN-PLACEHOLDERS: create empty files for the in-app VivaScore scan

VivaScore has whitelisted our domains, so the face scan can now run inside the app. Claude is adding VivaScore's scan component by hand, the same way as the other VivaScore files.

The Base44 code editor can't create new files, so **please only create these 26 files under `public/vendor/viva-scan/`, each containing just the single line `placeholder`**. Claude will paste the real contents himself and check them against VivaScore's checksums.

Do **not** write any real content into them, and do not reference them from any page or component. Change no other file. Don't touch the 4 VivaScore files (`base44/functions/vivascore/entry.ts`, `src/components/health/VivaScoreStep.jsx`, `src/pages/HealthScanReturn.jsx`, `src/components/health/scanStrings.js`), AppSwitch values or records.

## Peoples files (written by Claude)
- public/vendor/viva-scan/scan.html
- public/vendor/viva-scan/scan.js
- public/vendor/viva-scan/scan.css
- public/vendor/viva-scan/sw.js

## VivaScore component files (from VivaScore's web embedded pack 1.0.0, copied unchanged)
- public/vendor/viva-scan/THIRD-PARTY-NOTICES.md
- public/vendor/viva-scan/version.json
- public/vendor/viva-scan/viva-scan.js
- public/vendor/viva-scan/wmea/app.css
- public/vendor/viva-scan/wmea/app.mjs
- public/vendor/viva-scan/wmea/assets/decompress.json
- public/vendor/viva-scan/wmea/assets/extraction/extraction_lib_0.1.0-beta.24_js.json
- public/vendor/viva-scan/wmea/assets/extraction/extraction_lib_0.1.0-beta.24_wasm.json
- public/vendor/viva-scan/wmea/assets/models/blazeface_0.1.0-beta.24_onnx.json
- public/vendor/viva-scan/wmea/assets/models/facemesh_0.1.0-beta.24_onnx.json
- public/vendor/viva-scan/wmea/assets/models/ort_wasm_simd_threaded_wasm.json
- public/vendor/viva-scan/wmea/language/strings.de.json
- public/vendor/viva-scan/wmea/language/strings.en.json
- public/vendor/viva-scan/wmea/language/strings.es.json
- public/vendor/viva-scan/wmea/language/strings.fr.json
- public/vendor/viva-scan/wmea/language/strings.it.json
- public/vendor/viva-scan/wmea/language/strings.ja.json
- public/vendor/viva-scan/wmea/language/strings.pt-BR.json
- public/vendor/viva-scan/wmea/language/strings.pt.json
- public/vendor/viva-scan/wmea/language/strings.zh.json
- public/vendor/viva-scan/wmea/lib/index.mjs
- public/vendor/viva-scan/wmea/stylex.css

Reply with the list of files you created. That's all for this step.

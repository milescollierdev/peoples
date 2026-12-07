# Face-scan screens in the five languages (owner's developer files)

Replace or add these files exactly as attached. Drop the .txt ending and don't rewrite anything:
- `VivaScoreStep.jsx.txt` → `src/components/health/VivaScoreStep.jsx`
- `HealthScanReturn.jsx.txt` → `src/pages/HealthScanReturn.jsx`
- `scanStrings.js.txt` → `src/components/health/scanStrings.js` (new file)

What changed: every user-facing string in the two scan files now comes from `scanStrings.js`. That file follows the app language through `useT()` from `src/lib/i18n.js` and falls back to English. Nothing else changed: same logic, same backend calls.

Do not edit `base44/functions/vivascore/entry.ts`. Do not change any other file. After this, `scanStrings.js` is one of the developer's files too, so leave it alone in future changes.

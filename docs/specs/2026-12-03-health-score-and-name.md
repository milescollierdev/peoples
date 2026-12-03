# Health score from VivaScore + rename the app to "Peoples"

Same ground rules: never edit `base44/functions/vivascore/entry.ts`, `src/components/health/VivaScoreStep.jsx` or `src/pages/HealthScanReturn.jsx`. Everything below only reads what is already saved on FaceScan (`vivascore_results`, `vivascore_measured_at`).

## 1. The overall score = VivaScore's `Longevity_Score`

Your report shows that the overall score VivaScore produces is the item with type `Longevity_Score` (e.g. 64 · Good). Add one shared helper, `src/lib/healthScore.js`:
- `getHealthScore(faceScan)` returns `{ value, label, measuredAt }` from the `Longevity_Score` item in `vivascore_results`. `label` is VivaScore's own band, e.g. "Good". It returns `null` if the scan isn't a VivaScore scan or has no such item.
- `getScoreHistory(faceScans)` returns the member's VivaScore scans that have a score, newest first.
- Use the item's numeric value as given; don't rescale it, and don't invent a maximum.

Call it **"Health score"** in the UI, with the small caption "VivaScore Longevity Score".


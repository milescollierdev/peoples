# Health score from VivaScore + rename the app to "Peoples"

Same ground rules: never edit `base44/functions/vivascore/entry.ts`, `src/components/health/VivaScoreStep.jsx` or `src/pages/HealthScanReturn.jsx`. Everything below only reads what is already saved on FaceScan (`vivascore_results`, `vivascore_measured_at`).

## 1. The overall score = VivaScore's `Longevity_Score`

Your report shows that the overall score VivaScore produces is the item with type `Longevity_Score` (e.g. 64 · Good). Add one shared helper, `src/lib/healthScore.js`:
- `getHealthScore(faceScan)` returns `{ value, label, measuredAt }` from the `Longevity_Score` item in `vivascore_results`. `label` is VivaScore's own band, e.g. "Good". It returns `null` if the scan isn't a VivaScore scan or has no such item.
- `getScoreHistory(faceScans)` returns the member's VivaScore scans that have a score, newest first.
- Use the item's numeric value as given; don't rescale it, and don't invent a maximum.

Call it **"Health score"** in the UI, with the small caption "VivaScore Longevity Score".

## 2. Where it shows

**Scan results** (Scan.jsx result stage, above the existing VivaScoreResults list):
- A big "Health score" card: the number, the band as a coloured badge (reuse the badge colours already used for VivaScore bands), and the date and time.
- If there is a previous scored scan, show the change: "▲ 3 since your last scan (12 Nov)", "▼ 2 …" or "Same as last time".
- One plain line: "Your health score sums up this scan. It's an estimate, not a diagnosis."
- Remove the `Longevity_Score` row from the detailed list below so it doesn't show twice.

**Profile** — a "Health score" card near the top:
- the latest score with its band and date, and the change since the previous scan;
- a tiny history of the last 5 scores (date + number; simple text or small dots, which also work in low-data mode);
- a "Take a new scan" button.

Empty state: "No health score yet — take a face scan to get yours." with a button to /scan.

It updates automatically. It always reads the newest VivaScore FaceScan, so a new scan changes it as soon as its readings are saved. After the scan readings are applied, invalidate or refetch the Profile and Home queries so there's no stale value.

**Home:** a small "Health score 64 · Good" line on the readings card, linking to Profile.

**Nurse room** (IntakePanel): show the member's latest health score with its band and date, delivered through careDesk.room like the rest of the scan.

**Visit summary printable page:** include the health score from that visit's scan.

Admin-skipped scans (`vitals_source: "admin_skip"`) and older non-VivaScore scans have no score and are ignored.

## 3. Rename the app from "HealthVerify" to "Peoples" everywhere in code
- `index.html` `<title>`, meta tags, any manifest/PWA name and short_name, the favicon title.
- Every user-facing string, email subject/body and sender display text written in code that says "HealthVerify" or "Health Verify" becomes "Peoples".
- Search the whole codebase (src, base44/functions, base44/shared, locales) and list every place you changed.
- Keep entity names, function names, routes and URLs exactly as they are.
- If the email sender name ("HealthVerify App") or the app's own name can only be changed in the dashboard, tell me where, and I'll do it.

## 4. Reply with
- the files changed;
- the list of renamed spots;
- confirmation that the three VivaScore files were not modified.

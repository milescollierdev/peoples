# Headline score: VivaScore's HealthScore (not the Longevity Score)

VivaScore's CTO confirmed that the headline number is the **HealthScore**. It is a separate object returned next to the list of observations. The Longevity Score is just one of the observations. We currently lead with Longevity, which is wrong.

## Ground rules (unchanged)
- **Do not edit** `base44/functions/vivascore/entry.ts`, `src/components/health/VivaScoreStep.jsx`, `src/pages/HealthScanReturn.jsx` or `src/components/health/scanStrings.js`. The only exception is step 1 below, which replaces `entry.ts` with the attached file exactly as given.
- Don't change any AppSwitch values. Don't delete any records.

## 1. Replace the backend function with the attached file
Replace the full contents of `base44/functions/vivascore/entry.ts` with the attached `vivascore-entry.ts.txt`, byte for byte. Don't reformat or "improve" it. What changed:
- The `observations` action now also returns `data.healthScore`:
  `{ score, previousScore, benchmark, benchmarkScore, calculatedAt, insights: [{ heading, text }] }`, or `null` if VivaScore hasn't calculated one yet.
  - Insights are already sorted by importance (at most 5), translated by VivaScore into the requested language, and have their placeholders filled.
- `applyToFaceScan` now saves the same object on the FaceScan as `vivascore_health_score`, and returns it as `data.healthScore`.

## 2. FaceScan entity: add one field
Add `vivascore_health_score` (object, optional) to FaceScan. Give it the same read rules as `vivascore_results`: the member who owns the scan, nurses through careDesk, and admins.

## 3. Update `src/lib/healthScore.js`
- `getHealthScore(faceScan)`:
  - **First choice:** if `faceScan.vivascore_health_score?.score` is a number, return
    `{ value: score, previous: previousScore, insights, measuredAt: calculatedAt ?? vivascore_measured_at, source: "healthscore" }`.
  - **Fallback for older scans:** the existing Longevity_Score logic, with `source: "longevity"`.
  - Otherwise return `null`.
- Keep `getScoreHistory`. It now uses `getHealthScore`, so old and new scans both appear.
- Use the number exactly as given. Don't rescale it, and don't invent a maximum or a band.
- Add `getLatestLiveHealthScore()`. It calls the backend function `vivascore` with `{ action: "observations", language }` and returns `data.healthScore`. Use it on Profile when the newest scan has no `vivascore_health_score`.
  - Cache it with React Query for 10 minutes.
  - On any error it returns `null` quietly.

## 4. Where it shows
**Scan results** (Scan.jsx result stage):
- The big "Health score" card now shows the HealthScore number.
- Caption: **"VivaScore Health Score"** for new scans, "VivaScore Longevity Score" for old ones.
- The change line ("▲ 14 since your last scan" / "▼ …" / "Same as last time") uses the previous scored scan in history. If there isn't one, use `previousScore`.
- Under the card, add a **"What's shaping your score"** list showing the insights (heading in bold, then the text). Hide the list if there are none.
- **Put the Longevity_Score row back** in the detailed results list. It was hidden because it used to be the headline; now it's an ordinary observation.
- Keep the line "It's an estimate, not a diagnosis."

**Profile** "Health score" card:
- Show the same number, caption, change line and the top 3 insights, with a "See all" link to the latest scan's results.
- The history of the last 5 scores stays as it is.

**Home:** the small "Health score 712" line uses the new value.

**Nurse room** (IntakePanel, through careDesk.room): show the HealthScore with its date and the top 3 insights.

**Visit summary printable page:** the HealthScore from that visit's scan.

## 5. Languages
Translate every new label into all five languages (zu, xh, sn, en, af) in the usual locale files, with the usual draft-translation comment. That covers "VivaScore Health Score", "What's shaping your score", "See all" and the change lines. Insight text comes from VivaScore already in the member's language; don't translate it.

## 6. Reply with
- the files changed;
- confirmation that `entry.ts` matches the attached file exactly, and that `VivaScoreStep.jsx`, `HealthScanReturn.jsx` and `scanStrings.js` were not modified.

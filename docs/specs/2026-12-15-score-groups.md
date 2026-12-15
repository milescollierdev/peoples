# Show the score groups that build the Health score (VivaScore's advice)

Willie at VivaScore reviewed the app on 15 Dec: "What's shaping your score" currently lists the score's insights (tips). It should show the **groups** that build the score, each with its own value. This is how VivaScore intends the score to be read.

## The data (already available, no backend change needed)
Claude updated the `vivascore` function by hand. The saved health score (`FaceScan.vivascore_health_score`, and `healthScore` in the function's answers) now also carries:
- `level`: the overall rangeLevel: Poor, Fair, Average, Good or Excellent, or null
- `groups`: a list of `{ key, name, score, previousScore, level }`, e.g. `{ key: "HeartAndBloodPressure", name: "Heart & Blood Pressure", score: 54, previousScore: 61, level: "Average" }`. The four usual groups are Heart & Blood Pressure, Activity & Movement, Metabolic & Weight and Mind & Mood. `name` comes from VivaScore in the member's language.

Scans saved before today have no `groups`.

## 1. "What's shaping your score" shows the groups
On the score card (Scan page, Profile, and the scan detail page):
- One row per group, in the order given: the group name, its score out of 100 as a number and a thin bar, and its level word (Poor / Fair / Average / Good / Excellent) in the matching colour. Colour is never the only signal: the word is always shown.
- If the group has a `previousScore`, show a small change ("▲ 5" / "▼ 7" / "No change").
- Under the rows, one line: "These four areas make up your Health score."
- The insights (tips) move below the groups under a heading **"Tips for you"**, showing the first two, with **"See all"** for the rest.
- If a scan has no `groups` (older scans), keep today's layout: the insights under "What's shaping your score".

## 2. Overall level beside the score
If `level` is present, show it under the big number (e.g. "Average"), in the same style as the group levels.

## 3. Scan chips and lists show the time on busy days
On Profile's recent-scan chips and anywhere else scans are listed by date: when there is more than one scan on the same day, show the time too ("15 Dec · 15:38 · 67"), so two scans with the same score don't look like a duplicate.

## Rules
- Do not edit `base44/functions/vivascore/entry.ts`, `src/components/health/VivaScoreStep.jsx`, `src/pages/HealthScanReturn.jsx` or `src/components/health/scanStrings.js`. Read the new fields; don't change how they're made.
- No AppSwitch changes. Don't create, change or delete any data records.
- New member-facing text in all five languages. Never name the supplier on member screens.

## Report back
The files changed, and what a member sees for a new scan (with groups) and an old scan (without).

# My scans: history of every face scan and its results

Members should be able to look back at every face scan they've taken and see all of its results, not just the latest one.

## Ground rules (unchanged)
- Do not edit `base44/functions/vivascore/entry.ts`, `src/components/health/VivaScoreStep.jsx`, `src/pages/HealthScanReturn.jsx` or `src/components/health/scanStrings.js`.
- Members only ever see their own scans, through the existing FaceScan read rules. Nurses keep using careDesk.
- Don't change AppSwitch values. Don't delete records.

## 1. "My scans" list (`/scans`)
- Newest first, one card per scan, showing:
  - the date and time;
  - the headline score: the HealthScore if saved (`vivascore_health_score.score`), otherwise the Longevity Score with a small "Longevity" label, exactly like the Profile chips;
  - the change against the previous scan with the same kind of score (▲/▼ n, or "Same as last time");
  - a one-line summary of the vitals (pulse, breathing rate);
  - verification status ("Verified" / "Under review").
- Tapping a card opens that scan.
- With no scans: "No scans yet", plus a "Take a scan" button.
- Show 20 at a time with "Show more".

## 2. Scan details (`/scans/:id`)
Use the same layout and components as today's scan result screen (ScanResult / VivaScoreResults / ScoreInsights), filled with that scan's saved data:
- **Headline score card**, with the scan's insights when saved (`vivascore_health_score.insights`).
- **Every saved VivaScore result** (`vivascore_results`), grouped as today (Heart, Breathing, Stress & mood, Metabolic, Other). Show the name, value and status, plus a ▲/▼ change against the same result type in the previous scan, if that scan has it.
- **Vitals, observations and indicators**, if saved.
- **Blood pressure:** keep today's behaviour exactly. Don't add new places that show BP numbers.
- The line "It's an estimate, not a diagnosis."
- A "Back to my scans" link.
- If the id isn't one of the member's scans, show "Scan not found" (no error details).

## 3. Trends (on `/scans`, above the list)
- A small line chart of the headline score over time.
- A dropdown to switch the chart to any result type that appears in at least 2 scans (e.g. Pulse, Breathing rate, Stress).
- Keep HealthScore and Longevity as separate series; never join them into one line.
- Use the chart library the app already uses; no new dependencies.

## 4. Ways in
- **Profile → Health score card:** make each history chip open that scan, and add a "All my scans" link.
- **Scan page:** add "See past scans", linking to `/scans`.
- **Home "Health score" line:** tapping it opens `/scans`.

## 5. Languages
Translate all new labels into all five languages (zu, xh, sn, en, af) in the usual locale files, with the draft-translation comment. That covers "My scans", "Scan details", "No scans yet", "Take a scan", "Show more", "Back to my scans", "Scan not found", "All my scans", "See past scans", "Trends" and the change lines. Result names and insight text come from VivaScore already translated.

## 6. Reply with
- the files changed;
- how many scans `/scans` shows for my account;
- confirmation that the four VivaScore files were not modified.

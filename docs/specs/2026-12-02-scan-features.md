# Scan features: prep coach, full VivaScore results, vitals trends

Use the shared components from the polish pass: card, section heading, EmptyState, ErrorState and skeletons.

## Don't touch
- `base44/functions/vivascore/entry.ts`, `src/components/health/VivaScoreStep.jsx` and `src/pages/HealthScanReturn.jsx`. Build around them.
- NSFAS sign-in, memberships and payments, and the nurse consult flow.

## 1. Scan prep coach (Scan page)
- Before `<VivaScoreStep>` appears in the start state, show a short **"Get ready"** screen with 4 tick-able tips, each with an icon:
  - Face a window or light, no strong light behind you.
  - Hold the phone at eye level, or rest it against something.
  - Remove glasses, hats and anything covering your forehead.
  - Sit still and breathe normally for about a minute.
- A **Continue** button reveals the VivaScoreStep form. Ticking boxes is optional and never blocks Continue.
- Add a "Don't show again" checkbox, remembered in localStorage under `healthScanPrepSeen` inside try/catch. When set, go straight to the form.
- **Never** show the prep screen when returning from VivaScore: if `pendingFaceScanId()` returns an id, skip it.

## 2. Full VivaScore results (ScanResult/ScanVitals, VisitDetail, Home latest-scan card)
- Below pulse and blood pressure, list every item in `FaceScan.vivascore_results`, using its `name`, `value` and `status` exactly as stored.
- Show `status` (Poor/Fair/Average/Good/Excellent) as a text badge, coloured from warm (Poor) to green (Excellent), and never colour alone.
- Add a one-line plain explanation per type, shown under the name. Use these exact strings and nothing for unknown types:
  - HeartRate_Instant: "How many times your heart beats per minute."
  - BPSystolic_Estimate_Instant / BPSystolic_Verified_Instant: "The pressure when your heart beats (the top number)."
  - BPDiastolic_Estimate_Instant / BPDiastolic_Verified_Instant: "The pressure between beats (the bottom number)."
  - RespiratoryRate_Instant: "How many breaths you take per minute."
  - HeartRateVariabilitySDNN_Instant: "Small changes in the time between heartbeats; higher usually means better recovery."
  - BloodOxygenLevelSPO2_Instant: "How much oxygen your blood is carrying."
  - HeartStressIndex_Instant: "An estimate of how much stress your heart is under right now."
- Under the list, show this line in small muted text: "Wellness estimates from a camera scan. Not a medical diagnosis."
- Never show temperature.

## 3. Vitals trends (Profile)
- Add a **"Your vitals over time"** section to Profile.
- Use the current user's FaceScans with `vitals_source === "vivascore"`, oldest to newest, showing at most the last 12.
- Draw a simple line chart with recharts (already available in the project; if not, plain SVG). It has a tab switcher: **Pulse** (`vitals.pulse_rate`), **Blood pressure** (two lines, systolic and diastolic), and **Breathing** (from the `RespiratoryRate_Instant` item in `vivascore_results`; parse the number from its `value`).
- The x-axis shows the date. Each tooltip shows the date and value(s). Skip scans that have no value for the selected metric.
- With fewer than 2 data points for a tab, show the EmptyState: "Do another scan to start seeing trends", with a button to /scan.
- Under the chart, show "Latest: … · Previous: …" for the selected metric, so changes are readable without the chart.

When done, list every file you changed and confirm the VivaScore files are untouched.

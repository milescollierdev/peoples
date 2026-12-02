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


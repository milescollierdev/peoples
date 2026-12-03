# Batch B: care features

The ground rules from Batch A still apply:
- Never edit `base44/functions/vivascore/entry.ts`, `src/components/health/VivaScoreStep.jsx` or `src/pages/HealthScanReturn.jsx`.
- Keep the existing ui-kit and Peoples style.
- Every screen needs loading, empty and error states.
- Nurses access data only through `careDesk` (service role plus the staff check), never through new RLS admin branches.
- Anything a launch decision might switch off goes in AppSwitch/Launch checklist.


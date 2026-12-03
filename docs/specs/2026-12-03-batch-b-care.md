# Batch B: care features

The ground rules from Batch A still apply:
- Never edit `base44/functions/vivascore/entry.ts`, `src/components/health/VivaScoreStep.jsx` or `src/pages/HealthScanReturn.jsx`.
- Keep the existing ui-kit and Peoples style.
- Every screen needs loading, empty and error states.
- Nurses access data only through `careDesk` (service role plus the staff check), never through new RLS admin branches.
- Anything a launch decision might switch off goes in AppSwitch/Launch checklist.

## 1. Alerts (in-app; SMS/WhatsApp and email come in Batch C)

Nurse portal:
- The queue page polls `careDesk.queue` every 15 seconds while visible.
- When a new member starts waiting:
  - play a short soft chime, only after the nurse has clicked anything once, because browsers block autoplay;
  - show a toast: "New member waiting: <first name>";
  - show the waiting count in the browser tab title, e.g. "(2) Peoples nurse portal";
  - show a browser notification if the nurse has allowed them. Add an "Enable desktop alerts" button in NurseLayout that asks for permission.
- A "Sound on/off" toggle in NurseLayout, remembered in localStorage (wrapped in try/catch).

Member side:
- On the consult waiting screen, poll every 10 seconds. When the consultation turns `live`:
  - show a big "Your nurse is ready — Join now" banner;
  - vibrate (if supported);
  - update the tab title.
- On Home, show a "Your visit starts in X minutes" card from 30 minutes before a booked visit.


# Batch 3: first impressions and fewer ways to get stuck

Same rules as before:
- **don't touch** [PROTECTED] files (NSFAS sign-in sheet and nsfasFaceLogin, memberships and payments, the nurse consult flow including finalizeConsultation, FaceIdGate, analyzeFaceScan);
- **don't touch** the `vivascore` function, `VivaScoreStep.jsx` or `HealthScanReturn.jsx`;
- use the shared ui-kit and the accessibility rules.

## 1. Onboarding you can't get stuck on (AppEntry / onboarding carousel / Login welcome slides)
- People who don't know to swipe get stuck. Add:
  - a clear **Next** button on every slide, and **Get started** on the last;
  - a **Skip** link (top right) on every slide except the last;
  - tappable dots.
- Keep swipe working. Keyboard left/right arrows also work.
- Slide text: one short headline and at most 2 short lines each.
- Leave the NSFAS "Sign in with facial recognition" button and its sheet exactly as they are. Don't move, restyle or rename them.


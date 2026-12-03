# Batch 2: make Peoples idiot-proof and friendly

The owner wants the app to be extremely easy for anyone, including first-time smartphone users. Use the shared ui-kit (Card, SectionHeading, StatusBadge, EmptyState, ErrorState, skeletons) and the accessibility rules from the polish pass.

**Don't touch** [PROTECTED] files (NSFAS sign-in, memberships and payments, the nurse consult flow, FaceIdGate, Plans, Trial, PaymentWall, PaymentMethods, PlanCard, Consult, ConsultRoom, CareRoom, CareTeam, IntakePanel, finalizeConsultation, analyzeFaceScan, nsfasFaceLogin), and don't touch the `vivascore` function, `VivaScoreStep.jsx` or `HealthScanReturn.jsx`.

## 1. "What's next" on Home
- At the top of Home (under the greeting), add **one** large "Your next step" card that always shows the single next thing to do in the care path, with one big button. Use the logic that already exists in `lib/trial.js` / the care path.
  - When everything is done, it says "You're all set" and offers "Start a new visit" when relevant.
- Number the care path steps (1, 2, 3…) with a short "why" line each, for example "Scan – measures your pulse in one minute".


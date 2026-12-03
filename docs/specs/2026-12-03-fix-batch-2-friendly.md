# Batch 2: make Peoples idiot-proof and friendly

The owner wants the app to be extremely easy for anyone, including first-time smartphone users. Use the shared ui-kit (Card, SectionHeading, StatusBadge, EmptyState, ErrorState, skeletons) and the accessibility rules from the polish pass.

**Don't touch** [PROTECTED] files (NSFAS sign-in, memberships and payments, the nurse consult flow, FaceIdGate, Plans, Trial, PaymentWall, PaymentMethods, PlanCard, Consult, ConsultRoom, CareRoom, CareTeam, IntakePanel, finalizeConsultation, analyzeFaceScan, nsfasFaceLogin), and don't touch the `vivascore` function, `VivaScoreStep.jsx` or `HealthScanReturn.jsx`.

## 1. "What's next" on Home
- At the top of Home (under the greeting), add **one** large "Your next step" card that always shows the single next thing to do in the care path, with one big button. Use the logic that already exists in `lib/trial.js` / the care path.
  - When everything is done, it says "You're all set" and offers "Start a new visit" when relevant.
- Number the care path steps (1, 2, 3…) with a short "why" line each, for example "Scan – measures your pulse in one minute".

## 2. Help everywhere
- A small **"Need help?"** link in the page header of Home, Scan, Symptoms, Pharmacy and Profile. It opens a bottom sheet with 3–5 short FAQs for that page, written for that page. Examples:
  - **Scan:** "The camera won't open", "The scan says try again", "How long does it take?", "Is my face stored?" (answer: no video or photo is stored by Peoples; only the readings).
  - **Symptoms:** "What should I type?", "Is Ayo a doctor?" (no – Ayo collects information for the nurse).
  - **Pharmacy:** "When will my medicine arrive?", "How do reminders work?"
- Each sheet ends with "Still stuck? Contact support". Use a `SUPPORT_CONTACT` constant in one place (`src/lib/support.js`), defaulting to a mailto link to the app owner's email if one is configured, otherwise the text "Ask the clinic team". Don't invent a phone number.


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

## 3. Before the scan: check the phone can do it (in ScanPrep, not VivaScoreStep)
- **In-app browser check:** detect in-app browsers, where the camera scan often fails or loses the sign-in (user agent contains FBAN, FBAV, Instagram, Line/, WhatsApp, Snapchat, TikTok, or `; wv)` on Android). Also detect a home-screen app (`window.matchMedia('(display-mode: standalone)').matches` or `navigator.standalone`). When detected, show a friendly yellow notice at the top of the prep screen:
  - Text: "For the scan to work, open Peoples in Safari or Chrome."
  - A **Copy link** button that copies the current site URL and confirms "Link copied – paste it into Safari or Chrome".
  - Members can still continue at their own risk.
- **Camera check:**
  - if `navigator.mediaDevices` is missing, show "This browser can't use the camera. Please open Peoples in Safari or Chrome.";
  - if `navigator.permissions?.query({ name: 'camera' })` reports `denied`, show short, phone-specific steps to allow the camera for this site (iPhone: Settings › Safari › Camera; Android Chrome: tap the lock icon › Permissions › Camera);
  - **never** call getUserMedia here.
- **Offline check:** if `navigator.onLine` is false, disable Continue and show "You're offline – connect to the internet to scan".

## 4. Offline banner (whole app)
- A slim banner at the top: "You're offline. Some things won't load until you reconnect." It appears and disappears automatically with the online/offline events. It's announced politely (`aria-live`).

## 5. Feedback after every action
- A small success toast after every save or creation outside the protected files: profile saved, reminder set, reminder turned off/on, dose marked, symptom check finished, and so on. One toast system app-wide (sonner if already present, otherwise the existing toaster).
- Every async button: disabled with a spinner while working, so no double taps.

## 6. Confirm before anything hard to undo (non-protected only)
- Turning off a medication reminder: "Stop reminders for <medicine>?"
- Deleting anything a member created (if such actions exist outside protected files).
- Leaving the Symptoms chat with an unsent message typed: "Leave without sending?"

## 7. Plain language pass (non-protected screens)
- Rewrite labels and helper text at about a 12-year-old reading level: short sentences, no jargon. Some substitutions:
  - "HRV" → "Heart rate variability (how your heartbeat varies)"
  - "Triage" → "Check"
  - "Intake" → "Your details for the nurse"
  - "Adherence" → "Doses taken"
- **Use one brand name everywhere in member-facing text: "Peoples".** Don't rename the Base44 app itself.
- Dates: "Today, 10:30", "Yesterday, 18:05", otherwise "3 Dec, 10:30", in the member's local time.
- Numbers: at most 1 decimal place. Hide units when the value is missing.

## 8. Safe defaults
- Every page outside the protected files that loads data must show a skeleton while loading, and an ErrorState with **Try again** plus **Back to home** on failure. No endless spinners, no blank pages.
- Add an app-wide React error boundary around the routed pages. On a crash, show "Something went wrong" with **Reload** and **Back to home**, and log only `error.message` to the console.

When done, list every file you created or changed by section number, and confirm that no protected or VivaScore file was changed.

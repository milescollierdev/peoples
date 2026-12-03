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

## 2. Symptoms: "I forgot to mention something" (finding #19)
- After Ayo's summary is ready, show a secondary button **"Add something I forgot"**. It re-opens the input for **one** more message.
- When it's sent, run the existing symptomTriage summary step again so the session summary, urgency and primary symptom update. Show "Summary updated".
- Allow this **only** while no Consultation exists for this SymptomSession. If a consultation already exists, show "Your nurse already has your details. Tell them in the consultation." instead.
- Don't change any consult-flow file. Only Symptoms.jsx, SymptomChat.jsx and symptomTriage if needed.

## 3. Readings for Ayo come from the server, not the browser (finding #68)
- In `base44/functions/symptomTriage/entry.ts`, stop trusting `scan_context` sent by the browser. Load the member's latest FaceScan **server-side**: the current user's most recent record, using `asServiceRole` with an ownership check (`created_by_id` or `created_by` equals the current user).
- Build the context with the same rules as `lib/vitals.js`: VivaScore readings and risk estimates labelled as estimates, admin_skip giving "scan skipped", no temperature, and no invented blood pressure numbers.
- If the browser still sends `scan_context`, ignore it.
- Keep the function's input and output shape otherwise unchanged.

## 4. "Finish your profile" nudge on Home
- If the member is missing any of: ID number, mobile number, or delivery address, show a small card under "Your next step": "Finish your profile so we can deliver your medicine", with a **Finish profile** button to `/profile`. The card scrolls to and highlights the first missing field.
- Hide it once all three are filled. **Never** block anything with it.

## 5. Friendly session expiry
- If any non-protected page gets a 401 or 403 from the SDK during use, show a toast "You've been signed out. Please sign in again." and send the member to `/login`. Return them to the page they were on after sign-in, if the login flow supports a return URL.
- **No** loops: do this at most once per page load.

When done, list the files by section and confirm that no protected or VivaScore file changed.

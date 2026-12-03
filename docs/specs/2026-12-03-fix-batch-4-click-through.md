# Batch 4: issues found by clicking through the app as a member

Same rules:
- **don't touch** [PROTECTED] files (NSFAS sign-in sheet and nsfasFaceLogin, memberships and payments, the nurse consult flow including CareRoom, IntakePanel and finalizeConsultation, FaceIdGate, analyzeFaceScan);
- **don't touch** the `vivascore` function, `VivaScoreStep.jsx` or `HealthScanReturn.jsx`.

## 1. Scan result: remove the "Compared with your age" card (ScanComparison) – IMPORTANT
With VivaScore data it shows **"Blood pressure 0/0 mmHg – BELOW RANGE"**, built from missing numbers. It also says pulse 56 is "BELOW RANGE" in red, while VivaScore rates the same reading "Average". Conflicting verdicts are confusing and alarming.
- Stop rendering ScanComparison wherever it appears (Scan result, VisitDetail, Home).
- VivaScore's own rating badges are the single source of truth for "good/average/poor".
- Also remove the paragraph under it ("Blood pressure and pulse rate sit below the usual range…").

## 2. Scan result: hide empty boxes
- The "FACIAL HEALTH SCAN" summary card renders empty when `scan.summary` is blank (always the case now). Don't render it when the summary is empty.
- Keep only **one** disclaimer line under the results. Remove the duplicate paragraph "Your pulse and other readings were measured by the VivaScore camera scan…" or merge it into the existing one.

## 3. Scan result: the right next button
- "Continue to symptom check" must only show when the symptom step isn't done yet. Otherwise show the button from the "Your next step" logic (same label and target as the Home card).

## 4. Consent screen promise
- The consent text says "You can withdraw consent and delete your record from your profile at any time."
- If Profile has **no** working "delete my record" action, change the sentence to "You can withdraw consent at any time – ask the clinic team to delete your record." (use SUPPORT_CONTACT).
- **Don't** build a deletion feature. Report which case applied.

## 5. Symptoms page (member view)
- **Hide "Possible conditions"** (the condition names and reasons) from the member's Symptoms page. They were meant for the nurse. Keep them stored and shown in the nurse's intake/CareRoom exactly as now; don't edit those files.
- Rewrite the member-facing recommended action in plain words. Instead of "Proceed with video consultation for clinical assessment of hydration status…", show "Next: a short video call with a nurse." Keep the raw text for the nurse.
- **Red flags:** instead of a bare red bullet, show a clear box:
  - text "Tell the nurse straight away: <flag>";
  - for urgency `urgent`, add "If you feel much worse – for example you can't keep any fluids down, have trouble breathing or chest pain – call 10177 or go to your nearest emergency unit."

## 6. Pharmacy timeline
- Steps that **haven't happened yet** must not show a time as if done. Show "Expected around 12:00" in muted text, or nothing if there's no estimate.
- Done steps keep "Today, 10:45".
- "Delivery address to be confirmed" becomes a link: "Add your delivery address" → `/profile`, scrolling to and highlighting the address field.

## 7. Profile
- The ID number help text "Matched to your face scan before a nurse sees you" is no longer true. Change it to "Used to confirm who you are when you see a nurse. 13 digits."
- **Vitals over time:**
  - only use scans with `vitals_source === "vivascore"`;
  - the "Blood pressure" tab must only appear when at least two such scans have **both** BP numbers in `vitals`, otherwise hide it;
  - the "BP risk" and "Breathing" tabs follow the same at-least-two-points rule (empty state otherwise).

## 8. BMI shown twice with different numbers
- Profile's Body & BMI card uses profile height and weight (BMI 19.8). VivaScore's "Body Mass Index"/"BMI Estimate" results come from the height and weight typed into the scan form (they showed 28).
- In VivaScoreResults, show those two BMI items under the label "BMI from this scan", with the explanation "Based on the height and weight entered for this scan."
- On the Scan page, before VivaScoreStep, show a one-line reminder: "Check your height and weight are right – they affect your results." Use the profile values. **Don't** change VivaScoreStep.jsx itself.

## 9. Onboarding slide 2 (AccessSlide)
- The **Next** button sits higher on slide 2 than on the other slides, and "Swipe to access" text still shows. Put Next at the **same position** as on the other slides (bottom, full width), and remove the "Swipe to access" text.
- **Don't** change the NSFAS "Already a member? Sign in with facial recognition" link or what it opens. Keep it below the Next button.

When done, list the files by section. Report what you did for #4, and confirm that no protected or VivaScore file changed.

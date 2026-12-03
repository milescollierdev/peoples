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


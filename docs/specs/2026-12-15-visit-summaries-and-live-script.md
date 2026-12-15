# Visit summaries for nurse and patient, the HIV privacy rule, and a live script suggestion

Three changes to the visit flow. The nurse still decides everything clinical: the AI drafts and suggests, and nothing reaches the member until the nurse has signed.

## 1. Diagnosis codes (ICD-10) on every visit
- Add a **Diagnosis** step to the nurse's close-visit flow, before **Medicines**.
- The nurse adds one or more ICD-10 codes, each with its description (e.g. `J06.9 Acute upper respiratory infection, unspecified`). Provide a search over a built-in list of common primary-care codes, and also accept any code the nurse types if it has a valid ICD-10 format (letter, two digits, optional `.` and up to two more characters). At least one code is required to close a visit.
- Store the codes on the consultation (`diagnosis_codes`: list of `{code, description}`).
- Diagnosis codes are visible to the nurse, the care team and admins only. Never show the codes to the member.

## 2. Visit summaries
When the nurse closes a visit, two summaries are made from the intake (Ayo's symptom chat), the face-scan readings if any, the nurse's notes, the diagnosis codes and the confirmed script.

**Nurse summary (clinical)**
- Contents: presenting complaint, relevant history and allergies, scan readings, findings, diagnosis codes, medicines prescribed (exactly as signed), advice given, follow-up and red flags.
- The AI drafts it in the review step, labelled **"Draft by Ayo – check before signing."** The nurse can edit it, and it is saved only when the nurse signs and closes the visit.
- Visible on the visit and in the patient's history in the nurse portal, to nurses, the care team and admins.

**Patient summary (plain language)**
- Contents: what was discussed, what the nurse thinks is going on (in plain words, with no codes), how to take each medicine (from the signed script), what to do at home, warning signs and when to get help, and follow-up.
- In the member's chosen language, with the English underneath where that is already the pattern. The nurse sees it in the review step and can edit it before signing.
- Shown on the member's visit detail screen, and mentioned in the existing "visit closed" email/SMS.

## 3. HIV privacy rule (patient summary withheld)
If **any** diagnosis code on the visit starts with **B20, B21, B22, B23, B24 or Z21** (HIV disease and HIV without symptoms, including sub-codes such as B20.1):
- **No patient summary is created or stored.** The member's visit detail shows only: "Your visit is complete. Your nurse will discuss the details with you directly." (in the member's language).
- The "visit closed" email, SMS and any notification say only that the visit is complete. They must not name a diagnosis, condition or medicine.
- The **nurse summary is made as normal.** The nurse portal shows a grey note on that visit: "Sensitive diagnosis: patient summary withheld."
- Enforce this on the server, in the function that closes the visit (`finalizeConsultation`), not only in the screens: the check runs on the saved codes, and no member-readable summary exists for such a visit.
- If the nurse adds an HIV code to a visit that already has a patient summary, delete that patient summary and follow this rule.
- The script itself is not changed by this rule.

## 4. Live script suggestion during the visit
- In the nurse's visit (call) screen, add a **"Suggested script (Ayo)"** panel beside the call.
- It drafts suggested medicines from the intake and the nurse's notes so far, with a **Refresh** button. Each line shows medicine, strength, form, dose and directions, quantity, the "On formulary" badge, and the member's allergies and current medicines at the top.
- The panel is **information only**: it never creates a script and never changes anything.
- A button **"Use in Medicines step"** carries the current suggestions into the closing Medicines step, where each line must still be accepted, edited or removed one by one, as today. The NSAID warning and the formulary check run there as today.
- If the suggestion fails or takes more than about 15 seconds, show "No suggestion available right now". It must never block the call or the nurse.

## Rules
- Do not edit `base44/functions/vivascore/entry.ts`, `src/components/health/VivaScoreStep.jsx`, `src/pages/HealthScanReturn.jsx` or `src/components/health/scanStrings.js`.
- No AppSwitch changes. No deletions or changes to existing visits, summaries or scripts, except the HIV rule in section 3 for visits closed from now on.
- The app never changes a nurse's prescription by itself, and no script is created without the nurse's signed confirmation.
- Member-facing text in all five languages. Nurse-facing text in English and the nurse's chosen language, like the rest of the portal.
- Members can read only their own patient summaries. Nurse summaries and diagnosis codes are never readable by members.

## Report back
1. Files and entities changed, and the new fields.
2. Where the HIV rule is enforced on the server, and confirmation that no member-readable summary, email or SMS for such a visit names a diagnosis or medicine.
3. A walk-through: a normal visit (live suggestion → diagnosis J06.9 → Medicines → review both summaries → sign), then a visit with B24 (what the member and the nurse each see).

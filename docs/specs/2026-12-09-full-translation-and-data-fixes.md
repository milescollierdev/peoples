# Two jobs: (A) the whole app in the chosen language, (B) four data fixes

## A. Everything in the chosen language, except health readings

When someone picks isiZulu, isiXhosa, chiShona or Afrikaans, **every word the member or nurse sees must be in that language**. Right now many parts are still English. Example on Profile in isiXhosa: the card "Email me about my visits / Booking confirmations, a reminder before your visit, and "your nurse is ready"" is still English, and so are the "SCAN HISTORY" heading and "Facial health scan" rows.

### What stays in English (do not translate)
Only the **health readings** themselves:
- metric names and their values/units: Pulse, Blood pressure / BP, BP risk, HealthScore, Breathing (respiratory rate), Stress, HRV, SpO2, Temperature, BMI, Longevity, and the other VivaScore reading names; "83 bpm", "142/87 mmHg", "37.7 °C", etc.
- Proper names: Peoples, VivaScore, Google, NSFAS, pharmacy/courier names, people's names, medicine names.

Everything around them is translated: headings ("Scan history"), labels ("Your next scan", "Last scan"), dates (use the language's month names), the band words (e.g. "Good", "Average", "Needs attention"), buttons, empty states, toasts, errors, dialogs, sheets, the bottom navigation, settings rows and their descriptions, notifications and emails.

### How
1. Go through **every page and component** (member side, nurse side, admin side, onboarding, Profile, Home, Scans/My scans, Scan detail, Symptoms, Consult, Consult room, Visit summary/detail, Pharmacy, Prescription detail, Plans, Trial, Privacy, Terms page chrome, reminders, payment wall, consent gate, error states, toasts). Move every hard-coded English string into the locale files (`src/locales/*.js`, `ui/*`, `ui/cards-*`), filled in for all five languages. Use `useT` everywhere.
2. **Emails and in-app notifications** (base44/shared/notify.ts and anything that sends visit emails) must be written in the member's `preferred_language`.
3. **AI-written text shown to members** (symptom-chat replies, the symptom summary the member sees, the visit summary written for the member, HealthScore insights we generate ourselves) should be produced in the member's language: pass the language to the prompt. Keep medicine names and readings in English inside that text.
4. **Prescription dosage instructions**: show the translated instruction, and under it the original English in smaller grey text ("English: …"), because it's safety-critical. Never translate the medicine name or strength.
5. Nurse-facing clinical notes can stay in English, but the nurse app's own interface follows the nurse's chosen language like everything else.
6. When done, run a check that every `t()` key exists in all five languages, and grep the JSX for leftover hard-coded English sentences; list any you deliberately left in English and why.

### Do NOT edit these four files
`base44/functions/vivascore/entry.ts`, `src/components/health/VivaScoreStep.jsx`, `src/pages/HealthScanReturn.jsx`, `src/components/health/scanStrings.js`.
If an untranslated string lives in one of them, **don't change it**: list the file and the exact string in your report and I'll update it myself.

## B. Four data fixes

1. **South African medicine names and strengths.** New prescriptions must use South African names: **Paracetamol** (not Acetaminophen), and local standard strengths (Paracetamol 500 mg, not 325 mg). Wherever the prescribing form, the AI suggestions or any medicine list offers medicine names, use the SA name first (you may show the generic/US name in brackets only if helpful). Do not edit existing prescription records; they are medical records. For display only, existing items named "Acetaminophen" may show as "Paracetamol (acetaminophen)".

2. **Safety warning for anti-inflammatories.** When a nurse adds Ibuprofen, Diclofenac, Naproxen, Aspirin or another NSAID to a prescription and the visit's symptom session or notes mention vomiting, diarrhoea, dehydration, not drinking/keeping fluids down, reduced urine, kidney problems, pregnancy, stomach ulcers or asthma — or the latest scan shows BP ≥ 140/90 — show a clear amber warning in the nurse's prescribing screen: "Caution: anti-inflammatories can harm the kidneys when someone is dehydrated (and can raise blood pressure). Consider Paracetamol instead." The nurse can still continue (it's a warning, not a block), and the choice to continue is recorded on the prescription (e.g. `nsaid_warning_acknowledged: true`).

3. **Scans with no date / stuck "Under review".** Three FaceScan records have no `measured_at`, and most scans stay at verification "review". (a) Always set `measured_at` when a scan is saved (fall back to the record's created date); for display, any scan without `measured_at` uses its created date. (b) Find out why identity verification stays at "review" instead of finishing as verified / not verified, and fix it if the cause is outside the four VivaScore files. If it's inside them, tell me exactly where. Don't change existing scan values other than filling missing dates for display.

4. **Symptom session "primary symptom".** `primary_symptom` must store the member's own first description of their main symptom, word for word (in whatever language they typed), never the AI summary and never a follow-up answer like "Yes I have". Fix how it's set going forward; leave old records alone.

## Rules
- Don't touch the four VivaScore files (above). No AppSwitch value changes. No deleted records.
- Keep the app's look and tone.

## Report back
1. Files changed.
2. Number of new/updated translation keys per language, and confirmation all five have zero missing keys.
3. Anything left in English on purpose, and any strings found in the four VivaScore files.
4. What you found for the "review" verification issue.
5. Confirm the four VivaScore files and switch values are unchanged.

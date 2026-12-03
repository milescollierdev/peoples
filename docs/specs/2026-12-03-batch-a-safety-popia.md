# Batch A: safety, POPIA and compliance

The owner has asked for these features. They are building blocks for launch.

## Ground rules for every batch
- Do not edit these three files at all:
  - `base44/functions/vivascore/entry.ts`
  - `src/components/health/VivaScoreStep.jsx`
  - `src/pages/HealthScanReturn.jsx`
  
  If something needs to happen around the scan, do it in Scan.jsx or a wrapper.
- Keep the existing look: the ui-kit (Card, SectionHeading, StatusBadge, ListRow, ErrorState, Skeletons, ConfirmDialog), the Peoples branding, and plain, friendly words.
- Big tap targets. Make it idiot-proof: every screen has loading, empty and error states.
- Anything that a launch decision might need to switch off goes in the existing AppSwitch / Launch checklist system, with a clear label and description. Add it to the DEFAULTS in both helpers.

## 1. POPIA consent before the first scan
New entity `ConsentRecord`:
- Fields: `user_id`, `consent_type` (`health_data`, `face_scan`, `terms`, `privacy`, `marketing_sms`), `version` (string, e.g. `2026-12-v1`), `accepted` (bool), `accepted_at`.
- RLS: owner and admin read; owner create; no update/delete (a withdrawal is a new row with `accepted: false`).

New component `ConsentGate`:
- Shown once, before the member's first scan. Show it in Scan.jsx before VivaScoreStep renders, and before the first symptom check.
- Plain-language summary, short paragraphs, not legal walls:
  - what we collect: health answers, scan readings (pulse, BP risk, etc.), visit notes;
  - the face scan video is processed by our scan partner VivaScore to measure vital signs, and Peoples does not store your face video or photo;
  - nurses see this to care for you;
  - you can ask us to delete your data any time from Profile.
- Three separate tick boxes, all required:
  - "I agree to Peoples processing my health information to provide care";
  - "I agree to the face scan being processed by VivaScore to measure my vital signs";
  - "I accept the Terms of use and Privacy policy" (both links open the pages below).
- One optional tick box: "Send me SMS/WhatsApp reminders about my visits".
- Button "Continue" (disabled until the required boxes are ticked).
- Save one ConsentRecord per box with the current version. If the version changes later, ask again.

## 2. Privacy policy and Terms pages
- Public routes `/privacy` and `/terms`, outside ProtectedRoute, using the app's normal styling.
- Write sensible draft content for a South African telehealth service. Cover:
  - POPIA, including special personal information (health) and the purposes it is used for;
  - who sees the data (nurses, the pharmacy for orders, VivaScore for scan processing, hosting);
  - how long it is kept;
  - the member's rights (access, correction, deletion, objection);
  - how to complain to the Information Regulator;
  - for Terms: not for emergencies, nurse consults are not a substitute for emergency care, no guarantee of diagnosis, payments and cancellations.
- Use placeholders in square brackets where the owner must fill in details: `[Company legal name]`, `[Registration number]`, `[Information Officer name and email]`, `[Physical address]`.
- Put a visible note at the top of both pages, shown to admins only: "Draft — have this reviewed by a POPIA/legal adviser before launch."
- Add links to both pages in Profile and at the bottom of Login/Register.

## 3. My data: export and deletion requests
New entity `DataRequest`:
- Fields: `user_id`, `user_email`, `type` (`export`, `delete`), `status` (`open`, `in_progress`, `done`, `rejected`), `note`, `handled_by`, `handled_at`.
- RLS: owner create and read their own; admin read/update.

Profile gets a "My data" section:
- **"Download my data":** a backend function that gathers the member's own Profile/User fields, FaceScans, SymptomSessions, Consultations, Prescriptions, MedicineOrders, MedicationReminders and ConsentRecords into one JSON file and downloads it. It also logs an `export` DataRequest as `done`.
- **"Delete my account and data":** a ConfirmDialog that explains what happens and asks them to type DELETE. It creates a `delete` DataRequest with status `open` and shows "We've received your request. We'll confirm by email within 30 days."
  - Do NOT auto-delete anything; an admin handles it.
  - Prescriptions may legally need to be kept, so mention that some medical records may be kept as required by law.

## 4. Emergency help, everywhere it matters
New component `EmergencyButton`, a red outline "Emergency?" button. Tapping it opens a sheet with:
- "If this is an emergency, don't wait for a nurse."
- Big buttons: "Call ambulance — 10177" (`tel:10177`) and "Call from a cellphone — 112" (`tel:112`).
- "Signs of an emergency" (short list): chest pain, trouble breathing, signs of stroke (face drooping, arm weakness, slurred speech), severe bleeding, unconsciousness, thoughts of harming yourself.
- "Thoughts of suicide? SADAG 24-hour helpline: 0800 567 567" (`tel:0800567567`).

Show it on:
- the Symptoms flow (top right);
- the consult waiting screen and the member's consultation screen;
- visit detail;
- scan results when BP risk is in the high band or the pulse is outside 40–130.

In the nurse room, add a small "Emergency script" panel the nurse can open, with the same numbers and a "Mark visit as emergency referral" button. That button sets `consultation.emergency_referral = true` (add the field) and records the time.

## 5. Nurse prescribing permission
- Add `may_prescribe` (boolean) to StaffMember. Existing nurses get `true` so today's behaviour is unchanged.
- On the roster page, show it as a toggle with the help text: "Only switch this on for nurses who are legally authorised to prescribe (e.g. Section 56 authorised prescribers). Check with SANC."
- In `finalizeConsultation`, if the caller is a nurse with `may_prescribe === false` and the close-out includes a prescription or medicine order, refuse with "This nurse isn't authorised to prescribe. Please refer the member instead." Admins are not affected. Keep the function idempotent.
- In the nurse room UI, hide/disable the prescribe part for those nurses and show that message.

## 6. Reply with
- the files created or changed;
- confirmation that the three VivaScore files were not modified;
- anything you could not do.

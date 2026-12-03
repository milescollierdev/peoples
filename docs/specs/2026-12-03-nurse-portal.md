# Nurse portal: a nurse-only version of Peoples with Staff ID sign-in

The owner wants nurses to have their own login (Staff ID + password) and their own nurse-only area for running consultations. Build it as described below. Thank you for the report earlier. It shows the nurse pages currently only work for admins, because they rely on RLS admin branches and on User.list(). We will NOT add a custom "nurse" role to RLS. All nurse data access goes through one server-side function that checks the caller against a staff roster and uses the service role. That keeps every member-side RLS rule exactly as it is.

## Do not touch
- Memberships, plans, payments, FaceIdGate, NsfasSignInSheet / nsfasFaceLogin, Consult.jsx booking logic.
- `base44/functions/vivascore/entry.ts`, `src/components/health/VivaScoreStep.jsx`, `src/pages/HealthScanReturn.jsx` — do not edit these three files at all.
- Member RLS on Consultation, SymptomSession, FaceScan, Prescription, ConsultMessage, User — leave as is.
- What a consultation does clinically (intake, possible conditions, chat, video, finalising a prescription/order) stays the same. We are only changing who may do it and where it lives.


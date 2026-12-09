# Security round 4: fix the scan findings

The Base44 security scan (9 Dec, 16:45) reports 12 issues. Fix the four below. Leave the eight "Exposed secrets" findings alone: those are secret names the code reads that haven't been added in Secrets yet (PayFast, Daily, Twilio/Clickatell, VivaScore PROD). Miles will add the real values himself. Don't create placeholder secrets and don't edit `vivascore/entry.ts`.

## 1. Prescription and MedicineOrder records (High, both)
"Any invited user can access all Prescription records" / "…all MedicineOrder records". These hold medical data, so lock them down:
- **Members:** may read **only their own** records (Prescription where `member_id` is the signed-in user; MedicineOrder through its prescription's `member_id`, or add a `member_id` field to MedicineOrder if that's needed for a simple rule). Members may **never** create, update or delete either.
- **Nurses and care team:** access only through the backend functions they already use (care desk, `finalizeConsultation`, pharmacy/delivery functions), which use the service role **after** checking the caller is on the care team. No direct entity access from the nurse front end.
- **Admins:** full access.
- **Create:** only `finalizeConsultation` (service role, after the nurse's signed confirmation) may create a Prescription or MedicineOrder.
- Then test as a member (Pharmacy tab, prescription screen, reminders, delivery timeline), as a nurse (queue, close visit, printout) and as an admin. Everything must still load. If a screen reads these entities directly, move that read into a checked backend function rather than loosening the rule.

## 2. `staffLookup` can be run by anyone (High)
Today it runs without authentication and returns a nurse's email address for a Nurse ID (PN-0001, PN-0002…). Anyone can walk the IDs and harvest nurses' emails.
- **Nurses sign in with their work email and password** on the nurse sign-in page, like everyone else. Remove the "Nurse ID → email" step from the sign-in flow. After sign-in, the portal keeps showing their Nurse ID as now.
- `staffLookup` must **require a signed-in user** who is staff or admin, and must never return an email address to anyone else. If nothing uses it after the change, make it refuse all unauthenticated calls and say so.
- Update the nurse sign-in page wording (all five languages): "Sign in with your work email", plus a small line: "Forgot which email? Ask your admin."
- Check that no other public page or function returns staff or member emails, phone numbers or ID numbers without authentication. List anything you find and fix it the same way.

## 3. "Subscribe without payment" switch fails open (Low)
In `shared/switches.ts` the DEFAULTS map has `plans_without_payment: true`, so if the AppSwitch row were ever missing, everyone would get free memberships.
- **First, tell me the current AppSwitch row value for `plans_without_payment`, and whether the row exists.** Don't create, change or delete any AppSwitch row.
- Change the **code default** to `false`, and review every other default in that map: anything that grants access, skips payment, or switches off a safety check must default to the safe value. List each default you changed.
- If the row exists (it should, set to ON for testing), behaviour today stays exactly the same. If it does **not** exist, stop before changing the default and tell me, because that would switch the paywall on.

## 4. General check while you're in there
- Every backend function that reads or writes member data must identify the caller and check their role. List any function that doesn't, and fix it.
- Re-run the security scan when you're done and report the remaining issues. Only the eight secret-name findings should remain.

## Rules
- Don't edit `base44/functions/vivascore/entry.ts`, `src/components/health/VivaScoreStep.jsx`, `src/pages/HealthScanReturn.jsx` or `src/components/health/scanStrings.js`.
- No AppSwitch value changes, no record deletions, no changes to existing prescriptions or orders.
- The app never changes a nurse's prescription by itself.

## Report back
Per item: what you changed (files, entity rules), the test results as member, nurse and admin, the AppSwitch row status, the list of defaults changed, and the scan result afterwards.

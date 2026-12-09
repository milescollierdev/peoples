# SECURITY-ROUND-6: close the finalizeConsultation leak and limit the NSFAS face sign-in

Re-scan on 9 Dec, after round 5: the prompt-injection finding is gone. Two new findings remain besides the 8 secret names, which Miles will clear by adding the keys in Secrets, so leave those.

Do not touch the 4 VivaScore files (`base44/functions/vivascore/entry.ts`, `src/components/health/VivaScoreStep.jsx`, `src/pages/HealthScanReturn.jsx`, `src/components/health/scanStrings.js`), AppSwitch values or existing records. The app must never change a nurse's prescription.

## 1. finalizeConsultation: authorise before anything is returned (High)
**Finding:** the handler reads the consultation with the service role (around line 103). If `status === 'completed'` (around line 108), it returns that consultation's Prescription and MedicineOrder with `alreadyFinalized: true` before checking who is calling. Anyone who knows or guesses a consultation id could read another member's script and delivery address, and the same path can use up their trial.

**Fix:**
- Identify the caller first, at the top of the function, before any read that is returned or any write. The only callers allowed are:
  - the nurse assigned to that consultation, or a care-team member resolved from the roster as today;
  - an admin.
  Anyone else gets 403 with no detail, and that includes the member themselves, because members never call finalize.
- Move the `completed` early-return after that check. On that path, only return the ids and status the nurse's screen needs. Make no writes at all: no trial use, no order changes, nothing.
- Make sure the trial is used only once, on the first real finalisation, and only for that consultation's own member.
- Look for the same pattern in the other functions that read with `asServiceRole` and take an id from the request: careDesk, videoRoom, consultChat, exportMyData, payfastStatus and notifyBooking. Every one should check that the caller owns or is assigned to that id before it returns anything. Report what you find.

## 2. nsfasFaceLogin: keep it signed-out, but limit it (scan rates it High)
This is the NSFAS sign-in, so it has to work without a signed-in user. Don't add a sign-in requirement. Instead:
- Call the paid face-comparison service only when:
  - the NSFAS number matches an existing member;
  - that member has a stored reference photo;
  - the uploaded image passes basic checks (type, size limit, one face present if that check is cheap).
  Otherwise return the same generic "We couldn't sign you in" without calling the service.
- Keep the 5 tries per 15 minutes per number and per IP. Add a 20-per-day limit per number and an app-wide daily cap on face-comparison calls (for example 500). When the cap is reached, show "Face sign-in is busy, please try again later" and log it in the audit trail.
- Return nothing about the member until the match passes, as today.
- Tell me whether the scanner still lists it afterwards. If it does, that is expected for a sign-in endpoint and I will note it as accepted.

## 3. Report
For each item, say what you changed. Confirm the 4 VivaScore files are untouched and no records or switches changed.

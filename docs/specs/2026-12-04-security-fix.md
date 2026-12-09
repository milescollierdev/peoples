# Fix the Security page findings (proof of concept, app stays Private)

The app is a proof of concept and stays Private until next year. Please work through the 24 issues on Dashboard → Security. Rules for each group are below. Never edit `base44/functions/vivascore/entry.ts`, `src/components/health/VivaScoreStep.jsx` or `src/pages/HealthScanReturn.jsx`. If a finding points at one of them, tell me exactly what it says and I'll handle it.

## A. "Reads unregistered secret names" (Critical × 7)
These are dormant integrations (Daily, PayFast, Clickatell/Twilio, VivaScore production and test settings) whose secrets aren't set yet, on purpose.
- Do NOT add values, placeholders or fake keys.
- If the platform lets you register a secret NAME without a value, so the warning clears, do that. Otherwise leave them, and tell me they're expected.
- Make sure no code path logs or returns any secret value. Integrations must keep reporting "Not set up" when the secret is missing.

## B. "Anyone can run this function" (High × 5)
For each function flagged, tell me its name and do ONE of these:
- **If it should only be used by signed-in people:** make sure the first thing it does is `auth.me()`, returning 401 when there's no user. Then check the caller is allowed: the owner of the record, active staff, or an admin, whichever fits.
- **If it must be public by design** (the PayFast ITN webhook, `staffLookup`, `nsfasFaceLogin`, the sick-note `/verify` lookup, or a scheduled job): keep it public but harden it. Strictly validate input, return no personal data beyond what's needed, and add rate limiting where it makes sense. Scheduled jobs such as `sendReminders` must refuse to run when called by an ordinary visitor; use the platform's scheduled-call check or an admin check.
- **analyzeFaceScan** (the old AI-guessed vitals function) was flagged because it signs any file address the caller sends. If nothing in the app calls it any more, make it refuse every call with a clear "This function is retired" (410). Otherwise require auth plus an ownership check on the file's record. Tell me which.
- `careDesk` and `vivascore` already start with an `auth.me()` check. If either is flagged, explain why. Don't change vivascore.

## C. Static analysis (Medium)
1. **Private file URIs are signed without an ownership check:** wherever a function calls CreateFileSignedUrl, or processes a caller-supplied file URI, first confirm the caller owns the record holding that file (or is active staff/admin). Otherwise return 403.
2. **NSFAS face sign-in:** keep the feature and its launch switch exactly as they are.
   - Stop sending any email address, or whether an account exists, to the browser before the face match has passed.
   - Use one generic failure message.
   - Add rate limiting per NSFAS number and per IP (e.g. 5 tries per 15 minutes).
3. **staffLookup discloses emails for guessable IDs:**
   - Add per-IP rate limiting on top of the per-ID limit.
   - From now on, generate new Nurse IDs as PN- plus 4 random letters/digits (no 0/O or 1/I, e.g. PN-7K3Q) instead of a running number. Keep existing IDs, including PN-0001, unchanged.
4. **Free-subscription switch ON:** this is intentional for the proof of concept and is controlled by the Launch checklist. No change. Mark it as accepted if the page allows.
5. **integrationStatus is open to every member:** make it admin-only (403 for everyone else). The Integrations page already is admin-only.

## D. Dependencies (High)
Upgrade `zod` and `vite` to the nearest patched versions that fix the listed vulnerabilities without major-version breaking changes. Make sure the app still builds and runs. If a fix needs a breaking upgrade, tell me instead.

## E. Then
Re-run the security scan.

## Reply with
- each finding and what you did, one line each;
- what's left on the Security page and why;
- confirmation that the three VivaScore files were not modified.

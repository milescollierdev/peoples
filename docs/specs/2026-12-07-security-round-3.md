# Security round 3: findings from the fresh scan

The app stays a private proof of concept. Fix everything in part A and leave part B alone.

## A. Fix now

1. **Paid-tier enforcement is client-only (High).** Enforce membership limits in the backend functions that create consultations, prescriptions and medicine orders, not only in the UI. Respect the launch switches: when `plans_without_payment`, `trial_used_at_booking` or `admin_bypass_payment_wall` allow it today, keep allowing it, so nothing changes for the demo. The check must happen on the server.
2. **Nurses can be locked out with fake failed-login records (Medium).** Only the backend (service role) may create or change sign-in attempt records. Members and anonymous callers must not be able to write them (RLS). The lockout should count only attempts the server itself recorded.
3. **Raw internal error messages (Low).** Backend functions return a short, safe message and an error code to the client. Log the full error on the server only.
4. **Sick-note verification codes (Low).**
   - Generate codes with `crypto.getRandomValues`, at least 10 characters with no look-alike characters.
   - Rate-limit the public check endpoint, e.g. 20 checks per 15 minutes per address, using the platform's client address, not the left-most X-Forwarded-For.
   - Existing codes keep working.
5. **Face-check functions sign any private file URI (Low).** Only sign files that belong to the caller, or that were just uploaded in the same request. Admins and nurses with an active staff record may sign files for their consultations.
6. **Forged nurse messages in consultation chat (Low).** Set the sender role on the server from the caller's real identity. Members can only send messages as themselves; only active staff (via careDesk) can send as a nurse.

## B. Leave alone (go-live items)
- Unregistered secret names (Clickatell/Twilio, Daily, PayFast, VivaScore production).
- The free-membership test switch (`plans_without_payment`). It is on deliberately until launch.
- staffLookup stays public: nurse sign-in needs it.

## Do not
- Do not edit `base44/functions/vivascore/entry.ts`, `src/components/health/VivaScoreStep.jsx`, `src/pages/HealthScanReturn.jsx` or `src/components/health/scanStrings.js`.
- Do not change AppSwitch values. Do not delete records.
- Member sign-in, nurse sign-in (including PN-0001), booking and the face scan must all keep working as now.

## When done
Reply with what you changed for each item, and anything you could not fix and why.

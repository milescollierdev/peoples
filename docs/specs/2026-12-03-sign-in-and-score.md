# One sign-in page for members and nurses, Nurse IDs, admin demo nurse, VivaScore score (report)

The ground rules are unchanged:
- Never edit `base44/functions/vivascore/entry.ts`, `src/components/health/VivaScoreStep.jsx` or `src/pages/HealthScanReturn.jsx`.
- Keep the Peoples style.
- Keep all of today's member sign-in methods working exactly as they do now (email/password, Google, NSFAS facial sign-in, verify-email code, forgot password).

## 1. One sign-in page with a Member / Nurse choice

Whenever the app asks someone to sign in (`/login`, ProtectedRoute redirects, session expiry, the onboarding "Get started"/sign-in buttons), they land on the same page.

At the top of that page:
- the Peoples logo, then a large two-option switch: **"I'm a member"** | **"I'm a nurse"**;
- "I'm a member" is selected by default;
- remember the last choice in localStorage (wrapped in try/catch);
- `?as=nurse` preselects Nurse.

**Member:** exactly today's Login.jsx content and behaviour (all methods, returnTo, errors, links to Register / Forgot password / Privacy / Terms).

**Nurse:**
- the Nurse ID + password form that today lives on `/nurse/login`;
- the same staffLookup logic, rate limit, messages and Forgot-password link;
- after sign-in, go to `/nurse`.

Move the logic into a shared component so there is one copy.

Other changes:
- `/nurse/login` stays as a route but simply redirects to `/login?as=nurse`. The NurseGate "not signed in" redirect goes to `/login?as=nurse&returnTo=…`.
- Register stays member-only. On the Nurse side, show the line: "Nurses don't sign up here — your administrator gives you a Nurse ID."
- After a member signs in they go to their returnTo, as today. If a roster nurse (not an admin) signs in on the Member side, AppLayout already sends them to `/nurse`. Keep that.

## 2. Call them Nurse IDs

Rename every user-facing "Staff ID" to **"Nurse ID"**:
- the login form;
- NurseLayout header;
- the roster page;
- success cards, emails and error messages, e.g. "That Nurse ID and password don't match. Check them and try again." and "This Nurse ID is switched off…".

Keep the `PN-XXXX` format and all field/function names in code (`staff_id` etc.) as they are, so nothing breaks.

## 3. Demo Nurse ID for the owner (admin)

The owner wants a Nurse ID to demonstrate the nurse portal with.
- Add a StaffMember roster row for the owner's existing account (the admin account used in this editor, miles@eishcare.com):
  - the next free Nurse ID;
  - `full_name` from his user record;
  - title "Administrator (demo)";
  - active true;
  - `may_prescribe` false.
- Do NOT send an invite email and do NOT create a new user. His account already exists.
- Do NOT set, change or reset any password. He signs in with his Nurse ID and his own existing Peoples password.
- Tell me the Nurse ID it got, and whether his account has a password set or only uses Google sign-in, if the platform lets you see that. If it's Google-only, say so; he can set a password with Forgot password.


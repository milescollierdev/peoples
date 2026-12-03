# Nurse portal: a nurse-only version of Peoples with Staff ID sign-in

The owner wants nurses to have their own login (Staff ID + password) and their own nurse-only area for running consultations. Build it as described below. Thank you for the report earlier. It shows the nurse pages currently only work for admins, because they rely on RLS admin branches and on User.list(). We will NOT add a custom "nurse" role to RLS. All nurse data access goes through one server-side function that checks the caller against a staff roster and uses the service role. That keeps every member-side RLS rule exactly as it is.

## Do not touch
- Memberships, plans, payments, FaceIdGate, NsfasSignInSheet / nsfasFaceLogin, Consult.jsx booking logic.
- `base44/functions/vivascore/entry.ts`, `src/components/health/VivaScoreStep.jsx`, `src/pages/HealthScanReturn.jsx` — do not edit these three files at all.
- Member RLS on Consultation, SymptomSession, FaceScan, Prescription, ConsultMessage, User — leave as is.
- What a consultation does clinically (intake, possible conditions, chat, video, finalising a prescription/order) stays the same. We are only changing who may do it and where it lives.

## 1. New entities

`StaffMember`:
- `staff_id` (string, required, unique, format `PN-XXXX`, `PN-XXXX`…, upper case)
- `full_name` (string, required)
- `email` (string, required, lower-cased)
- `title` (string, default "Registered nurse")
- `active` (boolean, default true)
- `last_sign_in_at` (date-time)
- RLS: create/read/update/delete admin only (`{"user_condition":{"role":"admin"}}`). Nurses never read this table directly; the function below does it.

`StaffAccessLog` (POPIA audit trail):
- `staff_id`, `staff_email`, `action` (e.g. `open_room`, `start`, `finalize`, `send_message`, `sign_in`, `sign_in_failed`), `consultation_id` (optional), `at` (date-time)
- RLS: read admin only, no client create/update/delete (written only by the service role in functions).

## 2. Backend function `careDesk` (single entry point for nurses)

At the top of every action that is not public:
1. `const user = await base44.auth.me()`. No user means 401.
2. Load the active `StaffMember` whose `email` equals `user.email` (lower-case compare) through the service role. Allow if that record exists and `active === true`, OR if `user.role === 'admin'`. Otherwise return 403 `{ error: "not_staff" }`.
3. Use `base44.asServiceRole` for all reads/writes below.

Actions:
- `whoami` → `{ isStaff, isAdmin, staff: { staff_id, full_name, title } | null }`. Never return 403 for this one — a member just gets `isStaff:false`.
- `queue` → what CareTeam.jsx shows today (waiting / live / recent consultations), each with the member's display name and the fields the queue card already uses. Replaces CareTeam's direct entity reads and `User.list()`.
- `room` `{ consultationId }` → the consultation, its SymptomSession, its FaceScan (including `vitals`, `vitals_source`, `vivascore_results`, `vivascore_measured_at`), the member fields MemberBodyCard / IntakePanel currently read from the User record (only those fields, never the whole user object), and the ConsultMessages for that consultation. Logs `open_room`.
- `start` `{ consultationId }` → does exactly what CareRoom start() does today (status `live`, room fields), but sets `nurse_name` to the StaffMember `full_name` (admins: their `full_name`) and `nurse_title` to the StaffMember `title`. Logs `start`.
- `messages` `{ consultationId, since? }` → messages for polling.
- `send` `{ consultationId, text }` → creates the ConsultMessage with the SAME field shape CareChat creates today (sender/role fields identical), so the member side keeps reading it unchanged. Logs `send_message`.

## 3. `finalizeConsultation` changes (keep everything else identical)
- Line 19 check: allow the consultation creator, admins, OR an active StaffMember (same rule as careDesk).
- Lines 111 and 119: do these updates with the service role so a non-admin nurse can complete the close.
- `issued_by`: the StaffMember `full_name` (fall back to the existing `consultation.nurse_name || 'Care team'`).
- Make it idempotent: if the consultation is already `completed` and a Prescription/MedicineOrder for it already exists, return the existing ids and create nothing new. This fixes duplicate scripts on a double click or retry.
- Log `finalize` in StaffAccessLog.

## 4. Staff ID sign-in

New public page `/nurse/login` (`src/pages/nurse/NurseLogin.jsx`), outside ProtectedRoute and outside AppLayout:
- Peoples logo, heading "Nurse portal", subline "Sign in with your Staff ID".
- Field "Staff ID" (placeholder `PN-XXXX`; trim, upper-case as they type, accept `PN-XXXX` / `PN-XXXX` and normalise to `PN-XXXX`).
- Field "Password" with a show/hide toggle.
- Big "Sign in" button with a loading state. Pressing Enter submits.
- "Forgot password?" links to the existing `/forgot-password`.
- Small link at the bottom: "Not a nurse? Go to the Peoples app" → `/`.
- One friendly error for any failure: "That Staff ID and password don't match. Check them and try again." If the account is inactive: "This Staff ID is switched off. Please contact your Peoples administrator." Keep the existing "verify your email" handling the same way Login.jsx does.
- If already signed in as staff, go straight to `/nurse`.

How the sign-in works — preferred order, use the first one that works on this platform and tell me which you used:
- **A (preferred):** a public function `staffSignIn` `{ staffId, password }`. It looks up the active StaffMember by `staff_id` with the service role, then signs in with that email and password server-side, and returns only the access token. The page stores it with `base44.auth.setToken(token, true)` and does a full page load to `/nurse`. The email is never sent to the browser unless the password was right.
- **B (fallback if server-side sign-in isn't possible):** a public function `staffLookup` `{ staffId }` returns `{ email }` only for an active StaffMember, otherwise the same generic error. The page then calls `base44.auth.loginViaEmailPassword(email, password)` exactly as Login.jsx does.
- Either way, rate-limit by Staff ID: after 5 failed attempts in 15 minutes return "Too many attempts. Wait 15 minutes and try again." Count them using StaffAccessLog `sign_in_failed` rows. Log `sign_in` on success and set `last_sign_in_at`.

## 5. The nurse-only area

Routes (outside AppLayout, no member bottom nav):
- `/nurse` → queue (move the CareTeam.jsx UI here, now fed by `careDesk.queue`)
- `/nurse/room/:id` → room (move the CareRoom.jsx UI here, now fed by `careDesk.room/start/messages/send`; CareChat polls `messages` every 3 seconds while the room is open and the tab is visible)
- `/nurse/staff` → roster (admins only, section 6)
- Keep `/care` → redirect to `/nurse` and `/care/:id` → redirect to `/nurse/room/:id` so old links still work.

`NurseLayout`:
- Header with "Peoples · Nurse portal", the nurse's name and Staff ID, and "Sign out" (logs out and goes to `/nurse/login`).
- Admins see an extra "Nurse roster" link.

`NurseGate` wraps all `/nurse` routes except the login page:
- It calls `careDesk.whoami`.
- Not signed in: send to `/nurse/login`.
- Signed in but not staff: show a friendly page, "This area is for Peoples nurses", with buttons "Go to the Peoples app" and "Sign in as a nurse". Do not show any data.
- Staff: render the page.
- While checking: a skeleton, not an endless spinner. If whoami errors, show ErrorState with a Retry button.

This also fixes the hole where a member could open `/care/<their own id>` and get nurse controls. Remove all nurse controls from anywhere outside `/nurse`.

Member side:
- In AppLayout, if `whoami` says `isStaff && !isAdmin`, redirect to `/nurse`. Cache the whoami result in sessionStorage for the session.
- If whoami fails for any reason, treat the person as a normal member and do nothing. Members must never be blocked by this.
- Profile.jsx:311: replace the admin-only "Care team console" link with "Nurse portal" → `/nurse`, shown to admins and staff.

## 6. Roster page `/nurse/staff` (admins only), backed by admin-only function `manageStaff`

Admins can:
- **Add a nurse.** Fields: full name, email, title. The Staff ID is generated automatically as the next `PN-####`.
  - Then invite that email to the app as a normal user (`base44.users.inviteUser(email, 'user')` or the platform's equivalent).
  - Show the new Staff ID in a success card with a Copy button and the text: "Send this Staff ID to the nurse. They set their password from the invite email, then sign in at /nurse/login."
- **Turn a nurse off or on.** This is a switch. Off means careDesk refuses them on their very next request.
- **Resend the invite** for a nurse.
- **See the roster.** It shows Staff ID, name, email, title, active, and last sign-in.
- **See recent activity.** A simple table of the latest 50 StaffAccessLog rows.

Guard rails:
- Reject duplicate emails or Staff IDs with a clear message.
- Never delete StaffMember rows; deactivate them instead.

## 7. When done
Reply with:
- every file created or changed;
- which sign-in option (A or B) you used and why;
- confirmation that the three VivaScore files and the payment/NSFAS files were not modified.

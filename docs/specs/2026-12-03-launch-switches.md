# Launch switches: put every temporary shortcut behind an on/off switch

The owner has confirmed that these shortcuts are deliberate and temporary. Do NOT change how any of them behave today. Instead:
- wrap each one in a named switch;
- give the switch a default that keeps today's behaviour exactly;
- let the owner turn each one off from inside the app (no code edits) when it's time to launch.

## 1. Entity `AppSwitch`
Fields:
- `key` (string, unique)
- `on` (boolean)
- `label` (string)
- `description` (string)
- `updated_by` (string)
- `updated_at` (date-time)

RLS:
- read: any signed-in user (the values aren't sensitive);
- create/update/delete: admin only (`{"user_condition":{"role":"admin"}}`).

## 2. One helper, used everywhere
- **Frontend:** `src/lib/switches.js` exports `useSwitch(key)` and `getSwitch(key)`.
  - Read all AppSwitch rows once per session and cache them in memory.
  - If a key is missing, or loading fails, use the DEFAULT listed below. The default is always today's behaviour, so nothing breaks.
- **Backend:** `base44/shared/switches.ts` exports `getSwitch(base44, key)`.
  - Reads through the service role, with the same defaults.
  - Any function that honours a shortcut must check the switch on the server too, not just hide a button.
- Put the defaults in ONE place per side (a `DEFAULTS` object at the top of each helper), with a comment next to each one naming the files that use it.

## 3. The switches (default = ON = today's behaviour)

**`nsfas_skip_face_check`**
- Label: "NSFAS: allow 'Skip face check'"
- Today: the Skip face check option in the NSFAS sign-in is shown to everyone.
- When OFF:
  - hide the option;
  - make the server refuse any skip request with a friendly message: "Face check is required to sign in with NSFAS."

**`card_face_unlock_bypass`**
- Label: "Payments: card unlock without a face match"
- First look at what FaceIdGate does today now that no `image_uri` is saved, and keep exactly that when ON.
- When OFF: FaceIdGate requires a real face match. If the member has no reference photo, show "Card unlock needs a face photo on file. Please contact support." instead of failing silently.
- Tell me in your reply what today's behaviour actually is.

**`plans_without_payment`**
- Label: "Memberships: subscribe without paying (test mode)"
- Today: a plan can be subscribed with no payment step.
- When OFF: the subscribe button shows "Payments are coming soon" and does not create or upgrade a subscription. Also enforce this on the server if subscribing goes through a function.

**`trial_used_at_booking`**
- Label: "Trial consult is used up at booking"
- Today: the free trial consult is consumed when the visit is booked.
- When OFF: consume it when the visit is finalised instead. Do this in `finalizeConsultation`, keeping that function's idempotency. A cancelled or never-started booking then leaves the trial unused.

**`admin_skip_scan`**
- Label: "Admins can skip the face scan"
- Today: admins can skip the VivaScore scan (`vitals_source: "admin_skip"`).
- When OFF: hide that skip.
- Do this from Scan.jsx or wherever the skip button lives. Do NOT edit `src/components/health/VivaScoreStep.jsx`, `src/pages/HealthScanReturn.jsx` or `base44/functions/vivascore/entry.ts`. If the skip lives inside one of those files, stop and tell me instead of changing it.

If you find any other temporary or test-only shortcut while doing this (fake data, test bypasses, "for now" code), add it as a switch the same way and list it in your reply. Don't change its behaviour.

## 4. Admin page `/admin/switches` — "Launch checklist"
- **Access:** admin only. Non-admins get the standard "not available" screen.
- **Rows:** one per switch, showing the label, a plain-English description, an on/off toggle, and who changed it last and when.
- **Turning off:** turning a switch OFF asks for confirmation first ("Turn off …? Members will …").
- **Turning on:** turning one back ON just works.
- **Header:** "These are temporary shortcuts for testing. Turn them all off before you launch." Show a counter: "3 of 5 shortcuts still on".
- **Links:** add a "Launch checklist" link next to "Nurse portal" on Profile (admins only), and on the nurse roster page.
- **Reminder banner:** while any switch is ON, admins see a small banner at the top of Profile: "Test shortcuts are on — Launch checklist".
- **First visit:** if the page finds no AppSwitch rows, it creates them with the defaults above.

## 5. Do not touch
- The three VivaScore files named above.
- The nurse portal files, apart from adding the one link.
- Nothing else should change behaviour while every switch is ON.

## 6. Reply with
- the files changed;
- what FaceIdGate does today;
- any extra switches you added;
- confirmation that with every switch ON the app behaves exactly as before.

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


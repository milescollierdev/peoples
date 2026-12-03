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


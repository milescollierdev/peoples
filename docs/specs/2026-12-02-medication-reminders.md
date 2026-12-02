# Medication reminders (in-app only)

Members can choose to get daily in-app reminders for a prescribed medicine and tick doses off as taken. **In-app only:** no emails, SMS or push notifications, and no new integrations.

## Don't touch
- How prescriptions are created, the nurse consult flow, `finalizeConsultation`, memberships and payments, NSFAS sign-in, and the VivaScore files.
- Read Prescription and MedicineOrder records only. Don't change their schema or logic.

## New entities
- **MedicationReminder** with these fields:
  - `prescription_id` (string)
  - `medicine_name` (string)
  - `times` (array of "HH:MM" strings, 1–4 per day)
  - `start_date` (date)
  - `end_date` (date, optional)
  - `active` (boolean, default true)
  - `notes` (string, optional)
- **MedicationDoseLog** with these fields:
  - `reminder_id` (string)
  - `scheduled_for` (date-time)
  - `taken_at` (date-time, optional)
  - `status` (enum: taken, skipped)
- **Security for both:** each member can create, read, update and delete only records they created. Admins have full access.

## Where it appears
1. **PrescriptionDetail:** a "Set reminders" button opens a small sheet. In it the member can:
   - choose times (default 08:00, with "add time" up to 4),
   - pick the start date (default today) and an optional end date,
   - add optional notes.
   - On save it creates a MedicationReminder. If one already exists for that prescription, show "Edit reminders" / "Turn off" instead.
2. **Home:** a **"Today's medicine"** card, shown only when the member has active reminders. It lists today's doses in time order, with medicine name and time, and three possible actions:
   - **Taken:** creates a MedicationDoseLog with `status: taken`.
   - **Skip:** creates a MedicationDoseLog with `status: skipped`.
   - **Undo:** for 10 seconds after either action, deletes that log.
   - **Due now:** a dose is due when the current time is past its scheduled time and it isn't logged. Show it gently highlighted with "Due now".
   - **All done:** when every dose today is logged, show "All done for today 🎉".
3. **Profile:** a "Medicine reminders" section listing the member's reminders with on/off switches and a link to edit. Under it, a simple 7-day adherence row per medicine (taken / scheduled).
4. **While the app is open:** if a dose becomes due, show a small toast "Time for your <medicine>", once per dose per session, with a "Mark taken" button. Use local time.

## Polish
- Use the shared card, EmptyState and ErrorState, and follow the accessibility rules from the polish pass. Every action button needs a label. Status changes are announced with `aria-live`.

When done, list every file you created or changed.

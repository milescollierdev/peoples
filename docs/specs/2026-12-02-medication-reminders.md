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


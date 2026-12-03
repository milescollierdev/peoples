# Batch B: care features

The ground rules from Batch A still apply:
- Never edit `base44/functions/vivascore/entry.ts`, `src/components/health/VivaScoreStep.jsx` or `src/pages/HealthScanReturn.jsx`.
- Keep the existing ui-kit and Peoples style.
- Every screen needs loading, empty and error states.
- Nurses access data only through `careDesk` (service role plus the staff check), never through new RLS admin branches.
- Anything a launch decision might switch off goes in AppSwitch/Launch checklist.

## 1. Alerts (in-app; SMS/WhatsApp and email come in Batch C)

Nurse portal:
- The queue page polls `careDesk.queue` every 15 seconds while visible.
- When a new member starts waiting:
  - play a short soft chime, only after the nurse has clicked anything once, because browsers block autoplay;
  - show a toast: "New member waiting: <first name>";
  - show the waiting count in the browser tab title, e.g. "(2) Peoples nurse portal";
  - show a browser notification if the nurse has allowed them. Add an "Enable desktop alerts" button in NurseLayout that asks for permission.
- A "Sound on/off" toggle in NurseLayout, remembered in localStorage (wrapped in try/catch).

Member side:
- On the consult waiting screen, poll every 10 seconds. When the consultation turns `live`:
  - show a big "Your nurse is ready — Join now" banner;
  - vibrate (if supported);
  - update the tab title.
- On Home, show a "Your visit starts in X minutes" card from 30 minutes before a booked visit.

## 2. Nurse shifts and availability

New entity `StaffShift`:
- Fields: `staff_id`, `staff_email`, `starts_at`, `ends_at`, `note`.
- RLS: admin full; no client access for others. Nurses go through careDesk actions `myShifts`, `addShift`, `removeShift` (own shifts only, future only).

Nurse portal page `/nurse/shifts`:
- A simple week view with "Add shift" (date, start, end).
- Admins see all nurses' shifts and can add or remove them for any nurse.

Public function `availability`, for signed-in members:
- Returns open 30-minute booking slots for the next 7 days.
- A slot is open if a shift covers it and the number of booked consultations in that slot is below the number of nurses on shift.
- Return only times, never nurse names or emails.

Booking:
- New switch `booking_uses_shifts`.
  - Label: "Booking only shows times when a nurse is on shift".
  - Default OFF, so booking works exactly as today until shifts are entered.
- When ON, Consult.jsx shows only open slots from `availability`. If none are open, it says "No nurses are on duty in the next 7 days. Please check back later." plus the Emergency button.
- Also when ON, at booking set `nurse_name` to "Your nurse" instead of a random name from the hardcoded NURSES list.
- Separately, ALWAYS stop assigning random fake nurse names: `nurse_name` should be "Your nurse" until a real nurse starts the call (careDesk.start already sets the real name). Members must never see a made-up nurse name.

## 3. Visit summary and sick note

**Visit summary:**
- On VisitDetail (member) and in the nurse room (after the visit is completed), add a "Download visit summary" button.
- It opens a clean printable page `/visit/:id/summary` that calls `window.print()`, with a "Save as PDF" hint. It shows:
  - Peoples logo, member name, date and time, nurse name and title;
  - reason for visit (symptom summary);
  - scan readings (pulse, BP risk band, other VivaScore items, labelled as estimates);
  - nurse's notes / advice;
  - prescription items if any;
  - referral if any;
  - "This summary is not a medical certificate" (unless a sick note was issued).
- Members can only open their own visits; nurses can open any visit through careDesk.

**Sick note:**
- New switch `nurse_sick_notes`.
  - Label: "Nurses can issue sick notes".
  - Description: "Only turn on once you've confirmed your nurses may issue certificates of illness."
  - Default OFF.
- When ON, the nurse room has "Issue sick note" with:
  - from/to dates (maximum 3 days);
  - a short reason;
  - a "fit to return" date.
- New entity `SickNote`:
  - Fields: `consultation_id`, `member_id`, `issued_by_staff_id`, `issued_by_name`, `issued_by_title`, `from_date`, `to_date`, `reason`, `verification_code` (random 8 characters), `issued_at`.
  - RLS: the member reads their own; admin reads all; created only via careDesk.
- The member sees "Download sick note" on VisitDetail, as a printable certificate page with the verification code.
- Public route `/verify/:code` shows only: valid/not valid, issue date, dates covered and the nurse's name. Never the reason or any health details.

## 4. Referrals

In the nurse room, add "Refer to doctor or clinic", with:
- a type (GP, clinic, hospital/emergency, specialist, other);
- urgency (today, within a week, routine);
- a reason;
- optional facility name.

Save these on the consultation as `referral` (an object) via careDesk.

Member side:
- VisitDetail shows a referral card: "Your nurse recommends you see a <type> <urgency>".
- Show the reason, plus a "Find a clinic near me" button that opens `https://www.google.com/maps/search/clinic+near+me` (or "hospital near me" / "doctor near me" to match the type) in a new tab.
- Also show "Download visit summary" so they can take it with them.
- Include the referral in the visit summary.

## 5. Rating after each visit

New entity `VisitRating`:
- Fields: `consultation_id`, `member_id`, `stars` (1–5), `comment`, `created_at`.
- RLS: the member creates and reads their own; admin reads all.
- One rating per consultation.

When the member opens a completed visit that has no rating, show "How was your visit?": five big stars plus an optional comment, and "Thanks!" after sending. Nurses do not see individual ratings.

## 6. Admin dashboard `/admin`

Admin only. Data comes from a backend function `adminStats` (service role). Show cards for:
- Visits today / this week / this month.
- Average wait (booked or queued → live), in minutes.
- Scans completed (VivaScore) this week.
- Average rating and number of ratings.
- Open data requests (link to a simple list where the admin can set the status).
- Nurses on shift now.
- Emergency referrals this week.
- A small chart of visits per day for the last 14 days.

Add an "Admin dashboard" link next to "Launch checklist" and "Nurse portal" on Profile (admins only).

## 7. Reply with
- the files created or changed;
- the new switches;
- confirmation that the three VivaScore files were not modified.

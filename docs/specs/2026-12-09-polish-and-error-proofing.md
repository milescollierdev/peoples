# Polish and error-proofing pass

Goal: Peoples should feel calm and finished, and be very hard to use wrongly, especially for first-time smartphone users. **Keep the current brand:** the blue, the Peoples script logo, fonts, cards and layout style. This is polish, not a redesign.

I reviewed the member app on a phone-sized screen in isiXhosa, and the nurse portal on desktop. Work through the sections in order and report on each one.

## 1. Nothing may scroll sideways
On a 360 px wide phone, **Profile** (`/profile`) and **Symptoms** (`/symptoms`) currently scroll sideways: there is a horizontal scrollbar and the page wobbles. Find what is wider than the screen and fix it. Then check **every** member page at 360 px and 390 px and confirm none scroll sideways. Long isiXhosa/isiZulu words must wrap inside cards (`overflow-wrap: anywhere` on headings and labels); never cut them off or let them push the layout.

## 2. Back arrows only where there is somewhere to go back to
The bottom-tab pages (Home, Scan, Symptoms, Pharmacy, Profile) show a "‹" back arrow at the top left. A top-level tab has nothing to go back to, so remove it there. Keep back arrows on sub-pages (e.g. My scans, a booking step, scan results), and make them return to the parent page, not just "history back" (which can leave the app).

## 3. Finish the translations on member screens
These still show in English when the language is isiXhosa (and presumably the other non-English languages):
- Home journey: **"DONE"** badge, **"Your nurse"**
- Profile: **"Your record"**, **"Private to you and the nurses who care for you."**, **"Save details"** button
- Pharmacy delivery timeline: every step title and description ("Prescription received", "Sent to the partner pharmacy", "Being packed", "Your items are being dispensed", "Collected by courier", "On its way to the depot", "Out for delivery", "Your courier is on the route", "Handed to you at your address", …)

Add them to all five locale files. Then sweep **all member-facing components** for any remaining hard-coded English and move it into the locale files too. Keep these in English as before: health readings and units, medicine names, and the insight text that VivaScore itself sends. Report how many strings you added and confirm all five locale files have the same keys with zero missing.

## 4. Home journey: no confusing locked steps
- A **locked** step never shows a date, a nurse or "Your nurse". Instead it says what unlocks it, e.g. "Opens after your symptom check" (translated).
- A visit whose time has passed but that never happened (still "scheduled", e.g. the one on Mon 07 Dec 13:05) shows on Home as **"Missed visit"** with a **"Book a new time"** button, not as a locked or upcoming step. Don't delete or change the old visit record; this is display only.
- Only the **next** step has the strong blue style. Done steps are ticked; later steps are calm grey.

## 5. Forms that catch mistakes as you type
Applies to Profile, sign-up, booking and any form with these fields:
- **SA ID number:** digits only, exactly 13, valid date of birth in the first 6 digits, and a valid check digit (Luhn). Open the number keypad (`inputMode="numeric"`). Show a short, friendly message under the field as soon as it's wrong, e.g. "That ID number doesn't look right. Please check the 13 digits." Not just a red border.
- **Phone number:** South African mobile, accept `082 123 4567`, `0821234567` or `+27 82 123 4567`; number keypad; store it as `+27…`.
- **Height and weight:** height 100–230 cm, weight 25–300 kg; anything else gets a friendly "please check" message.
- **Required fields** are marked. If the Save button is disabled, a line next to it says what's missing ("Add your street address to save").
- After saving: a clear **"Saved"** confirmation (toast or tick) in the user's language.
- **Unsaved changes:** if someone edits Profile or the address and tries to leave, ask "Leave without saving?" with **Stay** / **Leave** buttons.

## 6. Buttons that can't be pressed twice, and errors people understand
- Every button that sends something (save, book, pay, send message, start scan, submit prescription, close visit) shows a spinner and is **disabled while it works**, so a double tap can't create two bookings, payments or messages.
- If something fails, show a short message in the user's language and a **"Try again"** button. Never show raw error text, codes, JSON or stack traces to members or nurses (log them to the console instead).
- Loading skeletons: if loading takes more than about 10 seconds, replace the skeleton with "This is taking longer than usual" and a **Try again** button.

## 7. "Are you sure?" before anything that can't be undone
Use a confirmation dialog for: cancelling a visit, changing or cancelling a plan, removing a saved address, ending a video call, a nurse closing a visit, and a nurse sending a prescription. The buttons say what they do (e.g. **Cancel visit** / **Keep my visit**), never "OK / Cancel". Translate them on member screens.

## 8. Easier to read and tap
- Member body text is at least 15 px. Small helper text and captions are at least 12 px and dark enough to read: the current light-grey helper text (e.g. under the ID number field) is too faint, so meet WCAG AA contrast.
- Every tappable thing is at least 44 × 44 px (chips, "Change", "Refresh", links like "Need help?").
- Every empty list says what to do next, with a button (e.g. no scans yet → "Do your first scan").

## 9. Nurse portal
- **Show the patient's name** on queue and "Recently seen" cards instead of the word "Member", with age and sex if we have them (e.g. "Thandi Mokoena · 34 · F"). Nurses need to know who they're calling.
- **Tidy the top bar.** Currently 8 links sit in one row: Formulary, Shifts, Language, Enable desktop alerts, Sound on, Nurse roster, Switch account, Sign out. Keep the main places on the left (**Queue**, **Formulary**, **Shifts**, **Nurse roster**). Put the rest (Language, Desktop alerts, Sound, Switch account, Sign out) in one menu under the nurse's name at the right. On a phone, the main places go into a compact menu.
- **Needs attention:** visits whose time has passed but that are still "scheduled" (like Mon 07 Dec 13:05) go in a separate **"Needs attention"** group at the top, with a red badge, instead of in the normal queue. Display only; don't change or delete them.
- **Review before sending:** before a prescription is sent or a visit is closed, show a short summary (patient, medicines with strength and directions, any warnings the nurse acknowledged). The final button is enabled only when the required fields are complete. The app still never changes a prescription by itself.

## Rules
- Do **not** edit `base44/functions/vivascore/entry.ts`, `src/components/health/VivaScoreStep.jsx`, `src/pages/HealthScanReturn.jsx` or `src/components/health/scanStrings.js`. If a scan screen needs a change, tell me instead.
- No AppSwitch changes, no record deletions, no changes to prices, plans or payments.
- Keep the brand (colours, logo, fonts).

## Report back
For each section 1–9: what you changed and which files. Also: how many strings you added to the locale files (with zero missing keys), the pages you checked at 360 px, and anything you couldn't do.

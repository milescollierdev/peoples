# Fix batch 1: bugs from your audit

Fix these findings from your audit. Keep fixes small and local. **Don't touch** anything marked [PROTECTED] (NSFAS sign-in, memberships and payments, nurse consult flow, FaceIdGate, Plans, Trial, PaymentWall, PaymentMethods, PlanCard, Consult, ConsultRoom, CareRoom, CareTeam, IntakePanel, finalizeConsultation, analyzeFaceScan, nsfasFaceLogin) or the `vivascore` function.

## 0. Replace one file exactly
Replace `src/components/health/VivaScoreStep.jsx` with the attached `VivaScoreStep.jsx.txt`, exactly as it is (drop the .txt). It only stops reading old per-tab leftovers and treats scan state without a timestamp as expired (finding 66).

## App shell
- **#1** Move `/health-scan/return` **outside** ProtectedRoute: it makes no API calls. Then `/scan` handles sign-in as usual.
- **#2** AppEntry: treat `healthScanPending` as pending only if `localStorage.healthScanStateAt` exists and is under 2 hours old.
- **#3** OnboardingPreview: set `localStorage.hv_welcomed = '1'` before navigating home.
- **#4** PageNotFound:
  - Add `<meta name="prerender-status-code" content="404">`.
  - Use member-facing copy: "We couldn't find that page", with a "Go home" button. Remove the developer text.
- **#5** index.html:
  - title "Peoples · Get Well",
  - meta description "Scan, check your symptoms and see a nurse – all in one place.",
  - remove the Base44 favicon reference (no custom icon exists yet).

## Home
- **#7** Fall back to "Order placed" when an order has no events.
- **#8** In the care path, show pulse and **BP risk** only, never raw blood pressure numbers.
- **#9** Use "Care team" when `nurse_name` is missing.
- **#11** Derive the free-steps count including `trial.consult_used`. **Read-only display change**: don't change trial logic.
- **#41** TodayMedicine: show a skeleton while loading instead of returning null.

## Scan
- **#12** Admin "Skip facial scan" must **not** write made-up readings:
  - create the record with `vitals: {}`, `vitals_source: "admin_skip"` and `vivascore_results: []`;
  - let `admin_skip` count as **done** for the care path and unlocking Symptoms, exactly where `vivascore` counts today;
  - everywhere readings are shown or used (ScanVitals, VivaScoreResults, VitalsTrends, Home, Profile history, VisitDetail, lib/vitals.js for Ayo and the nurse context), treat `admin_skip` as **"Scan skipped (admin)"**, with no numbers, and exclude it from trends;
  - the button stays admin-only, as now.
- **#13** finishVitals: reload the FaceScan by the id that was just completed (the one VivaScoreStep worked on), not "latest".
- **#14** Load-failure screen: add a secondary "Back to home" link.
- **#15** Consent copy: "A one-minute camera scan of your face. You'll see your results straight after."

## Symptoms
- **#16** Look up urgencyCopy with a fallback to the "routine" style. Never crash on an unknown value.
- **#17** If the opening Ayo call fails, show the inline error banner with **Try again**.
- **#18** On a failed send, remove the unsent bubble, put the text back in the input box, and show "Message not sent – tap send to try again".
- **#20** `primary_symptom`: take it from Ayo's summary when available, not from the first chat line.
- **#21** Before creating a SymptomSession, reuse an open (unfinished) one for this member and cycle. Guard against double creation with an in-flight flag.

## Prescription and reminders
- **#34** PrescriptionDetail: back button to `/pharmacy`.
- **#35** Treat `active` as on unless it is explicitly `false`. Saving the sheet keeps the current `active` value. Only the on/off switch changes it.
- **#36** Allow one reminder per **medicine** on a prescription. If the script has several items, the sheet first asks which medicine.
- **#37** TodayMedicine mark/undo:
  - add try/catch;
  - on failure, restore the previous state and show "Couldn't save – try again".
- **#38** One dose log per `(reminder_id, scheduled_for)`. Before creating, check for an existing log, so the toast and the card can't double-log. Fix adherence to count unique slots.
- **#39** DueDoseWatcher: a dismissed nudge may show again after 15 minutes if the dose is still not logged. Keep at most one toast visible at a time.
- **#40** ReminderSheet:
  - remove duplicate times;
  - the start date can't be before today;
  - the end date must be on or after the start date;
  - show inline errors.
- **#42** DeliveryTimeline: hide missing fields instead of printing "undefined" or empty labels.

## Profile
- **#43**
  - **ID number:** must be exactly 13 digits and pass the South African ID checksum (Luhn), with the error "Check your ID number – it should be 13 digits".
  - **Phone:** a South African mobile, 10 digits starting with 0 or +27; normalise to +27.
  - **Address:** required when saving delivery details.
  - Wrap the save in try/catch, with an inline error and a "Saved" confirmation toast.
- **#44** Scan history: show pulse and BP risk only.
- **#45** Sign out asks "Sign out of Peoples?" with Cancel / Sign out.
- **#46** If `full_name` is empty, show the email's first part, and initials from that.
- **#47** Covered by #43.

## Auth screens
- **#55** Register:
  - password at least 8 characters, with at least one letter and one number;
  - a show/hide password toggle;
  - a valid email format;
  - friendly error messages (map common SDK errors to plain sentences).
- **#56** Resend code: a 30-second cooldown with a countdown on the button.
- **#57** Login:
  - map "verify your email" to a message with a button to the verification step;
  - map wrong-password and unknown-email errors to "Email or password is incorrect".
- **#58** AuthContext: log only `error.message` (or a short code), never whole error objects.

## Helpers
- **#59** orderStage: sort events by time, then de-duplicate before deciding the current step.
- **#60** prettyDate: return "" for invalid dates.
- **#61** money: return "" for a missing price (callers hide the row).
- **#62** BodyMetricsForm: show why the button is disabled, with an inline range message per field.
- **#63** ScanCapture: guard `getContext` returning null. **Only if** ScanCapture is still used anywhere outside protected files; otherwise leave it.

## Check only (report, don't change)
- **#67** Confirm whether the Prescription and MedicineOrder read rules `{"data.member_id": "{{user.id}}"}` really let a member read their own records in Base44. Report yes or no with evidence. Don't change the rules.

When done, list every file you changed, by finding number. Confirm that no [PROTECTED] file and no `vivascore` function file was changed.

# Changelog

## 15 December 2026
- **Score groups on the score card (VivaScore's advice, Willie 15 Dec):** `vivascore` now saves the score's groups and overall level (hand edit, fingerprint → 274bd3fa18ecf6dd). The card shows Heart & Blood Pressure, Activity & Movement, Metabolic & Weight and Mind & Mood with their scores, levels and change; tips moved under "Tips for you"; scan chips show the time when a day has several scans. Published Private.
- Checked Miles's "67 / Same as last time": it was accurate. There were two real scans (15:35 and 15:38), both scored 67 by VivaScore. No data changed.
- **Polish pass 3** (spec `2026-12-15-polish-pass-3.md`, instructions 140–142), published Private:
  - No supplier names on member screens or in AI text ("Health score", "Longevity score", "face-scan readings"). The consent line and legal pages still name the scan partner, as a privacy disclosure.
  - Raw `sweep.scan.consent…` and `scans.subtitle` keys replaced with real text.
  - My scans: no stuck "Under review"; "Scan not completed" for scans without readings; one trend point per day; tidy spacing.
  - One missed-visit rule on Home, Visits, Consultation, the video room and the nurse queue. Unassigned or nameless nurses show an icon instead of "Yn".
  - Home shows a single next step.
  - Plans say "facial health scan" and "Symptom check with Ayo".
  - Nurse queue counts and member names fixed.
  - No data changed. The 4 VivaScore fingerprints are unchanged.
- **Test data removed (Miles confirmed):** the 18 Nov "kak" test visit: SymptomSession 6afdbc1baae6ce3b5d688bce, Consultation 6afdbfe4fea43a171dc1bccf, Prescription 6afdbffc4928f78c13e1e74a and MedicineOrder RX-652558. Nothing else was linked or touched.
- **Sent to Base44: visit summaries, HIV privacy rule and live script suggestion** (spec `2026-12-15-visit-summaries-and-live-script.md`). ICD-10 codes on every visit; a nurse summary and a plain-language patient summary on close; no patient summary (and neutral emails/SMS) for HIV codes B20–B24 and Z21; an information-only "Suggested script (Ayo)" panel during the visit. **Built and published (Private).** Codes live on a new clinician-only VisitNote record (the consultation is member-readable). The close-visit flow is now Diagnosis → Medicines → Review and sign, with 63 common ICD-10 codes plus any valid typed code. For HIV visits the server also clears the script's member-facing notes; the prescription lines are unchanged. The 4 VivaScore fingerprints are unchanged.
- **Miles's new address gets admin and nurse-portal access.** miles@peopleshealth.co.za is now an admin (was user), and staff roster entry PN-0001 now uses that email instead of miles@eishcare.com (an alias since 9 Dec). No code changed. may_prescribe on PN-0001 stays off.
- Willie Burger (VivaScore) approved as an app user so he can test the embedded scan.

## 10 December 2026
- **VivaScore face scan now runs inside the app** (VivaScore Health Scan for Web, embedded pack 1.0.0; VivaScore whitelisted peopleshealth.app). Tapping Start face scan opens a Peoples scan screen instead of VivaScore's website. Base44 can't set the special browser headers the scanner needs, so a small service worker serves the scanner files with those headers from inside the app. If a phone can't run it, the member is sent to VivaScore's hosted page as before, so no one is blocked.
  - `vivascore` function: the session also returns the scan request and session id.
  - `VivaScoreStep.jsx`: hands over to the in-app scan screen (new fingerprint `12e2e49fbdd62f3e`). `entry.ts` → `c4fc0f55aa02e405`, `scanStrings.js` → `c4f58940eda1c7c6`, `HealthScanReturn.jsx` unchanged.
  - New `src/vendor/viva-scan/` (scan screen, service worker, README). The 22 VivaScore pack files are stored in Base44 with a `.txt` suffix and match the pack exactly.
  - Busy and error wording in all 5 languages.
  - Specs 134-135. Published Private.
  - Tested on the Base44 preview: the scan screen opens isolated, the scanner loads, all model files are served, and a dummy request ends on the "not completed" screen as expected. A real scan on a phone at peopleshealth.app is the last check.

## 9 December 2026
- **Security round 4** (spec `2026-12-09-security-round-4.md`): Prescription and MedicineOrder records are readable only by the member they belong to; create/update/delete are admin-only (nurses work through the checked careDesk and finalizeConsultation functions). `staffLookup` needs a signed-in user and never returns an email; **nurses now sign in with their work email** (wording in all 5 languages). Code defaults for plans_without_payment, nsfas_skip_face_check, card_face_unlock_bypass, admin_skip_scan and admin_bypass_payment_wall are now the safe value (the live plans_without_payment row is still ON and was not changed). Every member-data function was audited. Re-scan: 12 → 9 issues, 8 of them the secret names still to be added in Base44 Secrets.
- **Security round 5** (spec `2026-12-09-security-round-5-triage-prompt.md`): hardens the triage, careDesk suggest and finalizeConsultation prompts against member-written instructions (fenced transcript, schema-checked output that fails safe to urgent, code-checked red flags the model can't lower, labelled AI summary for the nurse).
- **Security round 6** (spec `2026-12-09-security-round-6.md`): finalizeConsultation now checks the caller (roster nurse or admin) before returning anything, including for already-closed visits, which are read-only. Before this, anyone with a visit id could read that visit's script and delivery order. The trial is used only on the first real finalisation, for that visit's own member. The same owner/care-team check was confirmed or added in careDesk, videoRoom, consultChat, exportMyData, payfastStatus and notifyBooking. NSFAS face sign-in still works signed out, but only calls the paid face service for a real member with a reference photo, with per-number daily and app-wide daily caps.
- **Security scan result:** 12 issues → **1**. The one left is the unregistered secret names (VivaScore prod, PayFast, Daily, Clickatell, Twilio). It clears when the keys are added in Base44 Secrets. Published Private; the 4 VivaScore fingerprints are unchanged.
- **Rounded dropdowns:** one shared RoundedSelect replaces the browser's boxy select in 8 places (nurse formulary switcher, referral panel, shifts, roster/admin requests, member language picker, script and reminder medicine pickers, scan trends metric). The one native select inside a protected VivaScore file was left alone.
- **Formulary groups as dropdowns:** every condition (Chronic) and body system (Acute) is now a collapsible rounded card, closed by default (e.g. Addison's disease → Oral Corticosteroids → ingredient → products). Chips open the chosen group, search opens matches, Expand/Collapse all; the same in the prescribing side sheet.
- **The nurse prescribes; the AI only suggests** (spec `2026-12-09-nurse-confirms-prescription.md`). Before this, the AI wrote the script when a visit closed, with no nurse review. Now closing a visit has a Medicines step: Ayo suggests, and the nurse must accept, edit or remove each line (no "accept all"), can add their own from the formularies, or choose "No medicines needed". Then the nurse reviews, ticks "I have checked these medicines and I am prescribing them", and signs. The server (`finalizeConsultation`) refuses to create a script without that tick and an explicit list, and builds the script only from the nurse's lines. The AI writes only after-care notes and translations of the directions. The script stores the prescriber, SANC number, authorisation, confirmation time, the AI suggestion and per-line source. The nurse roster has SANC and authorisation fields. Ending a call on the member's side no longer issues anything.
- **Polish and error-proofing pass** (specs `2026-12-09-polish-and-error-proofing.md` + `-polish-follow-up.md`):
  - No sideways scrolling on phones (Profile and Symptoms fixed, global guard); long isiXhosa/isiZulu words wrap.
  - Back arrows only on sub-pages, returning to the parent page.
  - Member translations finished: 58 more strings in each of the five languages (DONE, Your nurse, Your record, Save details, pharmacy timeline and status, scan consent line, form checks, confirmations).
  - Home: missed visits show as "Missed visit" with "Book a new time"; locked steps say what unlocks them; only the next step is highlighted.
  - Forms check as you type: SA ID (13 digits, real date, Luhn), SA mobile, height 100–230 cm, weight 25–300 kg; number keypad; Save says what's missing; "Saved" confirmation; "Leave without saving?".
  - No double submits; friendly errors with Try again; "taking longer than usual" after 10 s.
  - Confirmations with named buttons for sign-out, ending a call, leaving with edits and a nurse closing a visit.
  - Member body text ≥ 15 px, helper text ≥ 12 px with AA contrast.
  - Nurse portal: patient name, age and sex on cards (the lookup was silently failing), tidy top bar with an account menu, "Needs attention" group for missed scheduled visits, review panel before closing a visit.
- **Bonitas BonCap Chronic Medicine Formulary (June 2026)** sent to Peoples: 2,010 entries grouped by condition (30, e.g. Asthma, Hypertension) → drug class → ingredient. The nurse Formulary page labels chronic lists by Condition, shows funding comments and scheme rules, and the "On formulary" check (information only) names every formulary that lists a medicine. Spec: `docs/specs/2026-12-09-chronic-formulary.md`.
- **Formularies in pgAdmin 4:** `database/formularies/load-formularies.ps1` loads Acute and Chronic into the local PostgreSQL copy. The converter now reads both Bonitas layouts.
- **Complete record of Base44 instructions:** `docs/base44-instructions-log.md` lists all 125 messages sent to Base44 since the start (typed instructions word for word, spec-file instructions linked), plus the missing 4 Dec security-fix spec. Two messages containing a secret and a login are redacted.
- Corrected the local-database guide: the export runs from `export-from-base44.js` in the browser (there is no in-app export page).
- **Bonitas BonCore Acute Formulary 2027** in the nurse portal: 1,168 medicines browsable as section (therapeutic class) → subsection (active ingredient) → products, with search, body-system and schedule filters, and an "On formulary" badge while prescribing. Admin → Formularies imports further lists (Chronic next). Converter and local loader in `database/formularies/`.
- **Whole app follows the chosen language**: every member screen, email, SMS and AI-written summary. Health readings and names stay in English; dosage instructions show the translation with the English original underneath.
- **South African medicine names** for new prescriptions (Paracetamol 500 mg).
- **Anti-inflammatory safety warning** for nurses when the member is dehydrated or has high blood pressure; the nurse must acknowledge it. The app never changes a prescription by itself.
- Scans always save their date; identity checks no longer stay "under review"; the symptom record keeps the member's own words.

## 8 December 2026
- **Language picker on every sign-in page** (quiet "English ⌄" pill) and all sign-in screens translated into five languages; the choice is saved to the profile.
- **Local PostgreSQL copy** running on Windows, with a read-only login so Claude can answer questions about the data.

## 7 December 2026 (later)
- **HealthScore headline** from VivaScore with five personal insights.
- **My scans**: history of every scan with trend charts.
- Third security round.

## 7 December 2026
- **Own database and API:** a PostgreSQL schema covering every data element in the app (38 tables), an ERD, DTOs for every table, and a REST API (108 endpoints, OpenAPI contract, 30 integration tests). This lets Peoples run on its own backend when needed.
- **Google Maps** switched on for address search, with the key limited to Peoples' own web addresses and the three Maps services it uses.
- **Address search:** live South African address suggestions as you type, a map with a draggable pin, "use my current location", and directions for drivers and nurses. Google Maps once the key is added, OpenStreetMap until then.
- **Languages:** isiZulu, isiXhosa, chiShona, English (South Africa) and Afrikaans, with a one-time picker before sign-in and a setting in Profile. Ayo replies in the member's language.
- Face-scan screens translated into all five languages.
- Custom domain `peopleshealth.app` connected.
- Second security round: removed the test-only VivaScore override, patched zod, required sign-in for face-scan analysis, and hardened the Nurse ID lookup.

## 4 December 2026
- First security review: backend functions protected, dependencies updated.

## 3 December 2026
- **Nurse portal:** Nurse ID sign-in, careDesk backend, queue, consultation room, shifts and roster.
- **Launch checklist:** every proof-of-concept shortcut is now an on/off switch.
- **Safety and POPIA:** consent before the first scan, Privacy and Terms pages, data export and deletion, emergency help, and nurse prescribing permission.
- **Care:** alerts, visit summaries, sick notes, referrals, ratings and the admin dashboard.
- **Integrations:** Daily.co video, PayFast payments, SMS/WhatsApp and email, all dormant until keys are added.
- **Access:** low-data mode, and memberships created server-side only.
- One sign-in page for members and nurses, with a demo Nurse ID for presentations.
- **Health score** from VivaScore shown on Profile and updated after every scan.
- Renamed **HealthVerify → Peoples**, with the new logo.
- Ayo speaks South African English.
- Branded no-reply emails.
- Wearable-data consent.
- Full app audit followed by four fix batches.
- Fixed the scan return so readings always save.

## 2 December 2026
- Scan prep coach, full VivaScore results and vitals trends.
- Blood-pressure risk shown instead of raw BP numbers.
- Medication reminders.
- Polish pass.

## 1 December 2026
- Real VivaScore vital signs replace AI estimates, and VivaScore becomes the single facial scan.

## 24 November 2026
- Project kick-off with VivaScore (Alula Technologies).

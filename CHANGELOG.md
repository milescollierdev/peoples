# Changelog

## 9 December 2026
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

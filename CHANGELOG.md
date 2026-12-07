# Changelog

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

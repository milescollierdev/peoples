# Peoples

**Telehealth for South Africa: a face scan, a nurse, and care that speaks your language.**

Peoples is a mobile-first web app. Members scan their face with their phone camera to get vital signs and a health score. They then talk to a registered nurse by chat or video, and get prescriptions, sick notes, referrals and medicine reminders, all in one place. The app is offered in **isiZulu, isiXhosa, chiShona, English and Afrikaans**.

> **Status:** proof of concept, in private development. A public launch is planned for 2027.

---

## What it does

| Area | Highlights |
|---|---|
| **Face scan** | One-minute camera scan powered by **VivaScore**: pulse, breathing rate, HRV, blood-pressure risk and an overall **health score** (Longevity Score). Includes a prep coach, full results and vitals trends over time. |
| **Ayo, the symptom assistant** | Guided symptom checker that replies in the member's language, with South African English by default. It hands a structured summary to the nurse. |
| **Nurse consultations** | Nurse portal with Nurse ID sign-in, a live queue, consultation room, shifts and roster. Nurses can issue prescriptions (with permission), sick notes and referrals. |
| **After the visit** | Visit summaries, ratings, pharmacy delivery timeline and in-app medicine reminders. |
| **Languages** | One-time language picker before sign-in, with a Language setting in Profile. Five languages across member and nurse screens. |
| **Privacy (POPIA)** | Consent before the first scan, separate wearable-data consent, data export and deletion requests, and Privacy and Terms pages. |
| **Safety** | Emergency help wherever it matters, offline banner, low-data mode, and confirmation before anything hard to undo. |
| **Admin** | Dashboard, roster management, email previews, integration status and a **Launch checklist** that controls every temporary proof-of-concept shortcut. |
| **Emails** | Branded no-reply emails in the Peoples look for password reset, verification and invites. |

## Built with

- **Base44**: React + Vite front end, entities with row-level security, Deno backend functions
- **VivaScore** (Alula Technologies): contactless vital-sign scanning and health scores
- **Daily.co**: two-way video (switched off until keys are added)
- **PayFast**: payments (switched off until keys are added)
- **Clickatell / Twilio**: SMS and WhatsApp reminders (switched off until keys are added)

## Repository layout

```
base44/
  functions/vivascore/entry.ts       VivaScore backend: auth, scan sessions, observations
  entities/                          VivaScore profile and observation cache
src/
  components/health/VivaScoreStep.jsx    The face-scan step
  components/health/scanStrings.js       Face-scan wording in five languages
  pages/HealthScanReturn.jsx             Where the scan returns to
  locales/                               App translations (where included)
database/
  schema.sql      PostgreSQL schema: 38 tables, 27 enum types, constraints and triggers
  erd/            Entity-relationship diagrams (SVG, PNG and Mermaid)
api/
  src/dto/        DTOs: validated request and response shapes for every table
  src/            REST API (Fastify): 108 endpoints that save and load the app's data
  openapi.json    The API contract, generated from the DTOs
  test/           Integration tests against a real PostgreSQL database
docs/
  specs/          Dated build specs: one per feature, in the order they were built
  ARCHITECTURE.md How the pieces fit together
  ROADMAP.md      What happens before launch
CHANGELOG.md      Everything shipped, by date
```

## How this project is built

Every feature starts as a written **build spec** in `docs/specs/`, which is then implemented in the Base44 app. The VivaScore integration in this repository is hand-written. Each change was verified byte-for-byte after deployment.

---

*Peoples is a proof of concept and is not a medical device. Scan results are wellness indicators, not a diagnosis.*

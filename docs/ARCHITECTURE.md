# Architecture

## Overview

```
Member's phone (web app)                       Nurse (web app, Nurse ID sign-in)
   │  React + Vite on Base44                          │
   ├── Face scan ─────► vivascore function ──► VivaScore API (auth, scan session, observations)
   │                       │  saves readings onto the member's FaceScan record
   ├── Ayo symptom chat ─► symptomTriage function (replies in the member's language)
   ├── Consultation ◄────► careDesk function ◄────────────┘  (all nurse data access goes through here)
   ├── Prescriptions, sick notes, referrals, reminders
   └── Alerts, emails ──► notify / email templates (no-reply)
```

## Key decisions

- **One door for nurses.** Every nurse read or write goes through the `careDesk` backend function. It checks for an active staff record (or an admin) before touching member data.
- **Real vitals only.** The face scan uses VivaScore measurements. No values are estimated by AI. Blood pressure is shown as a risk level, not raw numbers, following VivaScore's guidance for apps.
- **Scan state survives the round-trip.** The scan opens VivaScore's page and returns to the same domain the member started from, using an allow-list. Pending state lives in localStorage and expires after 2 hours.
- **Launch switches.** Every temporary proof-of-concept shortcut (skipped payments, admin bypasses and so on) is an `AppSwitch` row on the admin Launch checklist. Going live means turning them off; no code changes are needed.
- **Dormant integrations.** Video, payments and SMS are built but stay inactive until their keys are added.
- **Languages.** `src/lib/i18n.js` with one locale file per language. The choice is saved on the device and on the member's profile, and the profile wins across devices.
- **POPIA.** Consent records keep what was agreed, when, and in which language. Members can export their data or ask for it to be deleted.

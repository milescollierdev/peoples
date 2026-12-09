# Working rules for Claude on Peoples

These are Miles's standing instructions. Follow them every time, without being asked.

## 1. Everything goes into Obsidian
After any work on Peoples, and whenever Miles shares an idea or instruction (or Claude suggests one), update the Obsidian vault (via the obsidian connector):
- **Build Log** (`Peoples/Build Log/YYYY-MM-DD.md`): what was sent to Base44 and what shipped, that day.
- **Project History**: add a line for anything significant.
- **Decisions Log**: any decision, with the reason.
- **Ideas Backlog**: any idea, Miles's or Claude's.
- **Launch Checklist** / **My To-Dos**: tick off or add items.
- Never put passwords, API keys or patient data in the vault.

## 2. Every app-development instruction goes into GitHub
Every spec or instruction sent to Base44 (or any change to the app) must be committed to this repo:
- Specs: `docs/specs/YYYY-MM-DD-short-name.md` (the exact file sent to Base44).
- Data files sent with them (e.g. formularies): under `database/` with a README.
- Any of the four hand-written VivaScore files Claude changes: their latest version.
- Add a `CHANGELOG.md` entry for the day.
- Commit author: `Miles Collier <miles@eishcare.com>`, with the session attribution trailer. Push to `main`.

Base44's own GitHub sync isn't connected (only the app owner can connect it), so the specs in this repo are the record of every change until it is.

## 3. Base44 rules (unchanged)
- App stays **Private** when publishing.
- Base44 must never edit: `base44/functions/vivascore/entry.ts`, `src/components/health/VivaScoreStep.jsx`, `src/pages/HealthScanReturn.jsx`, `src/components/health/scanStrings.js`. Check their fingerprints after every build.
- No AppSwitch value changes and no record deletions without Miles's confirmation.
- The app never changes a nurse's prescription by itself.

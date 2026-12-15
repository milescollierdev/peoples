# Polish pass 3: calm, consistent and trustworthy everywhere

Peoples should feel like a calm, trustworthy nurse in your pocket: plain words, one clear next step, nothing that looks broken, unfinished or technical. These are the problems found in a walk through the member app and the nurse portal on 15 Dec. Fix each one, then look for others of the same kind.

## 1. Never show supplier names to members or in AI text
- The Scan page and Profile show **"VivaScore Health Score"** under the score. Change the label to **"Health Score"** everywhere a member sees it. The protected file `scanStrings.js` must not be edited: change the label in the components that render it (e.g. the score card), not in that file.
- AI-written summaries say **"VivaScore screening indicates…"** (nurse queue cards). Change the prompts so they say **"Face-scan readings show…"** and never name a supplier. Leave already-saved summaries as they are.
- Check every member-facing screen, email and SMS for any supplier name (VivaScore, Base44, Daily, PayFast in plain text, etc.) and replace it with a plain description. Payment pages that must show PayFast's own checkout are fine.

## 2. Raw text keys on screen
- The scan consent line shows **`sweep.scan.consentBefore`** and **`sweep.scan.consentLink`** instead of words. Add the missing strings in all five languages (e.g. "By starting, you agree to our" / "Privacy notice").
- Then search the whole app for any other `t("…")` key that has no translation, and fix those the same way.

## 3. Scan history looks unfinished
- Every scan on **My scans** shows **"UNDER REVIEW"**, even old ones with readings. A scan with readings is simply complete: show no badge (or "Complete"). Use "Under review" only while results are genuinely still coming back, and never for more than a few minutes.
- A scan with "No readings · No score saved" should say **"Scan not completed"** in grey.
- The trends chart repeats the same date on the x-axis (e.g. 01 Dec, 01 Dec; 03 Dec three times). Use one point per day (that day's latest scan), or label repeated days with the time.
- On Profile, the recent-scans list runs text together: **"07 Dec · 56LONGEVITY"**. Add spacing, and label the score type in plain words ("Longevity score").

## 4. Visits that are in the past must not look upcoming
- The member's **Video consultation** page still shows the 07 Dec visit as **SCHEDULED** with **"Enter waiting room"** a week later, while Home and the nurse portal call it **Missed**. Use one rule everywhere: once a booked visit is more than its length past its start time without having started, it is **Missed**, with "Book a new time". Show it the same on Home, Visits, Consultation and in the nurse portal.
- Unassigned nurse: the card shows initials **"Yn"** and "Your nurse". When no nurse is assigned yet, show a neutral person icon and **"Nurse to be confirmed"**.

## 5. Home: one clear story
- Home currently shows "Missed visit", "Your last visit is complete" and the care path all at once, which contradict each other. Show **one** next-step card at the top (the most important: missed visit to rebook, else unfinished symptom check, else scan due), and drop "Your last visit is complete" when there is a missed or upcoming visit.

## 6. Plans: honest wording
- Plans say **"facial diagnostic scan"**. The scan is not a diagnosis (the app says so elsewhere). Use **"facial health scan"** everywhere, in all five languages.
- **"AI symptom agent"** → **"Symptom check with Ayo"**, matching the rest of the app.

## 7. Nurse portal consistency
- The top counter says **WAITING 1** while the queue says "Nothing waiting". The missed 07 Dec visit is counted as waiting. Count only visits actually waiting now; missed visits go only under **Needs attention**.
- The missed-visit card shows **"Member"** instead of the member's name. Show the name, age and sex as the other cards do, or "Name not on file" if it is truly missing.

## 8. General feel
- Every page: one heading, one short line under it, consistent spacing, and the rounded cards and buttons used elsewhere. No page should look like a raw table or a debug screen.
- Empty states say what to do next in one friendly line, with a button.
- Dates follow one format everywhere ("Mon, 07 Dec · 13:05").

## Rules
- Do not edit `base44/functions/vivascore/entry.ts`, `src/components/health/VivaScoreStep.jsx`, `src/pages/HealthScanReturn.jsx` or `src/components/health/scanStrings.js`.
- No AppSwitch changes. Do not create, change or delete any data records. Fixes are in code, wording and display rules only; saved summaries, scans, visits and scripts stay as they are.
- The app never changes a nurse's prescription.
- Every new or changed member-facing text in all five languages.

## Report back
A short list of what you changed per section, and any other issues of the same kind you found and fixed.

# Wearable data consent

The owner needs consent for wearable data: smartwatches and fitness trackers such as Apple Watch, Garmin, Fitbit, Samsung and Huawei. There is no wearable integration yet. This is only the consent layer, so a future integration can check it. Same ground rules: never edit the three VivaScore files, and keep the existing consents working exactly as they do now.

## 1. New consent type
- Add `wearable_data` to the ConsentRecord `consent_type` options.
- Rows work as they do now: accepting adds a row with `accepted: true`, withdrawing adds a new row with `accepted: false`, and the latest row wins.
- Keep the current consent version as it is. Do NOT bump it: existing members must not be forced through the whole consent screen again.

## 2. Where people give it

**ConsentGate (new members):** add a 4th OPTIONAL tick box under the required ones, with this text:
- Main line: "I agree to Peoples collecting health data from my wearable device (such as a smartwatch or fitness tracker) to support my care."
- Small grey helper text: "This can include steps, heart rate, sleep and activity. Only you and the nurses who care for you see it. You can switch this off any time in Profile."

It's optional: Continue still works without it.

**Existing members:** show a one-time, dismissible card on Profile (not Home) if they have no `wearable_data` row yet:
- "Use a smartwatch or fitness tracker? Let Peoples use your wearable data to support your care."
- Buttons: "Allow" and "Not now". "Not now" records nothing and hides the card for 30 days (localStorage, wrapped in try/catch).

**Profile → My data:** add a "Wearable data" switch:
- It shows the current state and the date it was last changed.
- Turning it ON records acceptance.
- Turning it OFF asks first: "Stop using wearable data? We'll stop collecting it from now on. Data already collected stays in your record unless you ask us to delete it." Then it records the withdrawal.

## 3. For later integrations
- Add a helper `hasWearableConsent(userId)` in `src/lib/consent.js`, and a server version in `base44/shared/` (service role). Both read the latest `wearable_data` row.
- Any future wearable sync must call the server version and refuse if it returns false.
- `careDesk.room` returns `wearable_consent: true/false` for the member. The nurse intake shows a small chip, "Wearable data: allowed" or "Wearable data: not allowed", with no other detail.

## 4. Privacy policy
Add a short "Wearable data" section to `/privacy`, in plain South African English:
- what may be collected (steps, heart rate, heart rate variability, sleep, activity, blood oxygen where the device supports it);
- why (to give nurses a fuller picture);
- that it's optional;
- that it's processed under POPIA as special personal information;
- that the member can withdraw any time in Profile;
- that third-party device makers have their own privacy terms.

Keep the existing draft banner (admins only).

## 5. Data export
Include `wearable_data` consent rows in "Download my data". They're ConsentRecords, so check they're there.

## 6. Reply with
- the files changed;
- confirmation that existing consents and the consent version are unchanged;
- confirmation that the three VivaScore files were not modified.

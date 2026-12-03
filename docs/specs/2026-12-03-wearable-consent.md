# Wearable data consent

The owner needs consent for wearable data: smartwatches and fitness trackers such as Apple Watch, Garmin, Fitbit, Samsung and Huawei. There is no wearable integration yet. This is only the consent layer, so a future integration can check it. Same ground rules: never edit the three VivaScore files, and keep the existing consents working exactly as they do now.

## 1. New consent type
- Add `wearable_data` to the ConsentRecord `consent_type` options.
- Rows work as they do now: accepting adds a row with `accepted: true`, withdrawing adds a new row with `accepted: false`, and the latest row wins.
- Keep the current consent version as it is. Do NOT bump it: existing members must not be forced through the whole consent screen again.


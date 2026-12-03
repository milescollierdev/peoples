# Batch C: two-way video, real payments, SMS/WhatsApp and email

The owner hasn't opened accounts with these providers yet. Build every integration so that:
- it is complete and ready;
- it switches on by itself once the owner adds the secrets in Dashboard → Secrets;
- until then, the app behaves exactly as today. No errors, no broken buttons.

Same ground rules as before:
- never edit the three VivaScore files;
- nurses access data through careDesk;
- launch-relevant toggles go into AppSwitch;
- never log or return secrets to the browser;
- never put a secret in frontend code.

Add one admin page `/admin/integrations` with a card for each provider. Each card shows:
- status: "Not set up", "Test mode" or "Live", worked out server-side from which secrets exist;
- the exact secret names to add;
- a "Send test" / "Check connection" button where possible.

Link it from the Admin dashboard and the Launch checklist.

## 1. Two-way video — Daily.co

Secrets: `DAILY_API_KEY` and `DAILY_DOMAIN` (the subdomain, e.g. `peoples`).

Function `videoRoom` (careDesk-style checks):
- Allowed callers: the member who owns the consultation, or active staff/admin.
- For a consultation, create or reuse a private Daily room named after the consultation id:
  - `POST https://api.daily.co/v1/rooms` with `privacy: "private"`;
  - `exp` = 2 hours after the scheduled time;
  - `enable_chat: false`, because we already have chat;
  - `max_participants: 3`.
- Return a short-lived meeting token (`POST https://api.daily.co/v1/meeting-tokens`) for that room and that user only:
  - `user_name` = first name, or "Nurse <name>" for staff;
  - expires in 2 hours.
- Store only the room name on the consultation, never tokens.

VideoStage (member consult room and NurseRoom):
- If `videoRoom` says video is configured, embed the call using Daily Prebuilt (the iframe `https://<DAILY_DOMAIN>.daily.co/<room>?t=<token>`, or `@daily-co/daily-js` `createFrame`) with `allow="camera; microphone; autoplay; display-capture"`.
- Show clear "Allow camera and microphone" help if permission is denied.
- Offer a "Poor connection? Switch to audio only" button.
- If video isn't configured, keep today's VideoStage exactly as it is.
- Nurse closing the visit ends the room: `DELETE /v1/rooms/<name>`.


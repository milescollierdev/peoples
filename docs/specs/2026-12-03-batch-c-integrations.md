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

## 2. Real payments — PayFast (South Africa)

Secrets:
- `PAYFAST_MERCHANT_ID`, `PAYFAST_MERCHANT_KEY`, `PAYFAST_PASSPHRASE`;
- `PAYFAST_MODE` = `sandbox` or `live`.

Follow PayFast's developer documentation (developers.payfast.co.za) for:
- the redirect (custom integration) form;
- signature generation (MD5 of the URL-encoded parameter string in the documented order, with the passphrase);
- subscriptions (`subscription_type=1`, `frequency=3` for monthly, `cycles=0`);
- ITN (Instant Transaction Notification).

Function `payfastCheckout` (signed-in member):
- Input: plan id. It builds the payment fields server-side:
  - amount from the HealthPlan record, never from the browser;
  - `m_payment_id` = a new `PaymentIntent` id;
  - `return_url` / `cancel_url` on the address the member is using;
  - `notify_url` = the public `payfastItn` function URL;
  - item name, email, and the signature.
- Returns `{ action, fields }`. The browser then auto-submits a form to PayFast.

Entity `PaymentIntent`:
- Fields: `user_id`, `plan_id`, `amount`, `status` (`pending`, `paid`, `failed`, `cancelled`), `pf_payment_id`, `token` (PayFast subscription token), `created_at`, `paid_at`.
- RLS: owner read; admin read; writes service-role only.

Public function `payfastItn`:
- Verify all of the following, as PayFast documents them:
  - the signature;
  - that the source is PayFast: valid hosts, or the server-to-server validate call to `/eng/query/validate`;
  - that the amount matches the PaymentIntent;
  - that `payment_status` is `COMPLETE`.
- Only then activate or extend the Membership, exactly as the current "subscribe" code does, and mark the intent `paid`.
- Make it idempotent: the same `pf_payment_id` twice does nothing the second time.
- Log failures without secrets.

Plans page:
- When PayFast is configured AND the `plans_without_payment` switch is OFF, "Subscribe" goes through PayFast.
- After returning, show "Payment received — activating your plan…" and poll until the ITN has activated the membership (up to 60 seconds), then show the success state. On cancel, show "Payment cancelled. You haven't been charged."
- If PayFast is not configured, keep today's behaviour as controlled by the switch.

**Card storage audit — important.** Inspect the `PaymentMethod` entity and PaymentMethods.jsx and tell me exactly which fields are stored. With PayFast, card details are entered on PayFast's own page, so the app must never store:
- a full card number;
- a CVV;
- a full expiry together with the number.

If the app stores any of those today:
- stop saving them: keep only brand, last 4 digits, expiry month/year, and a nickname;
- write a one-off admin-run function `scrubCardData` that blanks those fields on existing rows;
- do NOT run it — tell me it exists, and I'll ask the owner.


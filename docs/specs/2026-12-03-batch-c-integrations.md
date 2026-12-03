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


# Branded emails that look and feel like the Peoples app + final "HealthVerify" clean-up

## 1. Last "HealthVerify" mention

The only remaining mention is a code comment in `base44/functions/vivascore/entry.ts`. As the owner of that file, I'm supplying the updated version (vivascore-entry.ts.txt). Replace the ENTIRE file contents with it, byte for byte. The only change is that comment line (590). Don't touch any other VivaScore file.

Then search everything once more, case-insensitive, for "healthverify", "health verify" and "health-verify": code, entities, functions, locales, public/, manifest, index.html, email text, toasts and alt text. Change any hit to "Peoples". Keep entity names, routes and URLs as they are.

## 2. One email design for every email the app sends

Create `base44/shared/emailLayout.ts` exporting `renderEmail({ preheader, title, intro, bodyHtml?, button?: { label, url }, footerNote? })`. It returns `{ subject?, html, text }`.

Design: match the app's look exactly.
- Light warm background (the app's page colour), with a centred white card (max 560 px, 16 px rounded corners, soft shadow) and generous padding.
- At the top, the Peoples script logo image (the same LOGO_URL the app uses), about 140 px wide, centred.
- The app's font stack (system sans-serif fallback). Title 22 px semi-bold, dark text. Body 16 px, line-height 1.5, grey-dark text.
- Primary button in Peoples blue #0374df (the app's primary), white text, 12 px rounded, full-width on mobile, 48 px tall. The same label style as the app's buttons, e.g. "Open Peoples", "Join your visit", "View your visit".
- Status chips styled like the app's StatusBadge when useful (e.g. "Booked", "Ready").
- Footer in small grey text:
  - "Peoples · Care from a real nurse, without the waiting room."
  - "If this is an emergency, call 10177 or 112 from a cellphone."
  - a "Manage email settings" link to Profile.
  - Add an unsubscribe-style line only for non-essential emails.
- Use table-based layout and inline CSS, so it renders in Gmail, Outlook and phone mail apps. Dark-mode safe: no white text on transparent backgrounds.
- Always include a plain-text version.
- Wording rules:
  - South African English, warm and short, using the member's first name.
  - Never put health details in the email (POPIA): no symptoms, readings, diagnoses or medicine names. Use "Your visit summary is ready — open the app to see it" style wording.
  - Dates as 3 December 2026, times in 24-hour format (14:30).

Apply it to EVERY email the code sends today:
- booking confirmation;
- the 30-minute reminder;
- "your nurse is ready";
- prescription/order updates;
- nurse alerts;
- data request acknowledgements;
- the nurse invite and roster emails;
- anything else that calls SendEmail.

List each one with its subject line. Subjects start with nothing fancy, e.g. "Your Peoples visit is booked for 14:30 today".

## 3. Password reset, email verification and invite emails

These may be sent by the Base44 platform rather than by our code. Tell me which they are:
- forgot password / reset;
- verify email / one-time code;
- the app invite.

For each one:
- If the platform sends it, tell me whether its template can be customised anywhere (dashboard setting, SDK option, or a custom email template feature) and what it already shows (it should now carry the app name Peoples and the new logo).
- If there's a supported way to brand it with our layout, do it.
- If the only way would be building our own password-reset token system, do NOT build it (security risk). Just report.
- If our own Forgot-password page shows any text around it, make that text match the app's style and SA English.

## 4. Preview

Add an admin-only page `/admin/emails` that renders each email template with sample data inside the app, so the owner can see how they look. Add a "Send me a test" button that sends that template to the signed-in admin's own email only. Link it from the Admin dashboard.

## 5. Reply with
- the files changed;
- the list of emails and subjects;
- the section 3 findings;
- confirmation that `base44/functions/vivascore/entry.ts` is now 691 lines with only the comment changed and the other two VivaScore files are untouched.

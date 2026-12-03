# Nurse sign-in page that works while the app stays Private (proof of concept)

The app stays **Private**. Signed-out visitors therefore always see Base44's own sign-in screen, which we can't change. The owner still wants to demonstrate the Nurse ID sign-in page. So make our own sign-in page (`/login`, with the Member / Nurse switch) usable by someone who is **already signed in**, as an "account switcher".

Same ground rules: never edit the three VivaScore files, and keep member sign-in behaviour unchanged.

## 1. /login works while signed in
- When a signed-in person opens `/login` (including `?as=nurse`), do NOT redirect them away. Show the normal page with the Member / Nurse switch, plus a small grey line at the top: "You're signed in as <first name>. Signing in below switches to that account." and a link "Continue as <first name>" back to their home (or `/nurse` for staff).
- Signing in with a Nurse ID + password, or with a member email + password, replaces the current session, then does a full page load to `/nurse` (nurse) or the returnTo/home (member). Make sure the old session's cached data (whoami cache in sessionStorage, query cache) is cleared, so the new account never sees the old one's data.
- A failed attempt must leave the current session exactly as it was: same messages, rate limit and logging as today.
- Test that `loginViaEmailPassword` while already signed in really swaps the session (`auth.me()` returns the new user afterwards). If it doesn't, log out first, but only after the Nurse ID lookup has succeeded and only right before the password sign-in. Tell me which way works.

## 2. Easy ways to reach it while Private
- **Profile** (everyone, at the bottom near Sign out): a link "Are you a nurse? Sign in with your Nurse ID" → `/login?as=nurse`.
- **First onboarding slide:** a small link "I'm a nurse" → `/login?as=nurse`.
- **NurseLayout header:** next to Sign out, add "Switch account" → `/login`.
- **NurseGate "not staff" screen:** the "Sign in as a nurse" button → `/login?as=nurse`. It must not sign the person out.

## 3. Demo note for admins
On the nurse side of `/login`, admins see a tiny grey hint (admins only): "Demo: your own Nurse ID is PN-XXXX with your normal Peoples password." Read the ID from the roster through careDesk whoami; don't hard-code it.

## 4. Reply with
- the files changed;
- which sign-in method worked for switching (section 1);
- confirmation that the three VivaScore files were not modified.

## 5. Emails come from a no-reply address, and say so

The owner doesn't want people replying to emails.
- In `base44/shared/emailLayout.ts`, add a clear line to EVERY email's footer, in the HTML and plain-text versions: "This email was sent from a no-reply address. Please don't reply — replies aren't read. Need help? Open Peoples and tap Help." Make "Open Peoples" a link to the app.
- Add the same line to the four platform templates in `base44/emails/` (PasswordReset, EmailVerification, UserInvite, AccessApproved).
- If the send call supports a sender name or reply-to option, set the sender display name to "Peoples (no-reply)". Never set a reply-to to a person's inbox. Tell me what the platform allows.
- Today's sending address is no-reply@notifications.base44.com. Once the custom domain is connected, the owner will change it under Domains → Sending address to no-reply@peopleshealth.app. Don't change any setting for that now.

# Show our own Member / Nurse sign-in page while the app stays Private

The app stays **Private**; it's a proof of concept and won't be released until next year. But the owner must be able to open and demo OUR sign-in page (the Member / Nurse switch with Nurse ID login) instead of Base44's hosted sign-in screen. Today, a signed-out visitor to `/login?as=nurse` is sent to the Base44 hosted page ("Welcome to Peoples", with the Google/Microsoft/Facebook/Apple buttons).

## 1. Find out where that redirect happens and report it
Most likely AuthContext / `App.jsx` calls `navigateToLogin()` / `redirectToLogin()` when the public-settings check returns `auth_required`, or ProtectedRoute does. Tell me the file and line.

## 2. Let our sign-in page render for signed-out visitors
- For these public routes, skip the platform redirect and render our page:
  - `/login` (with `?as=nurse`);
  - `/nurse/login`;
  - `/forgot-password` and `/reset-password`;
  - `/privacy` and `/terms`;
  - `/verify/:code`;
  - `/health-scan/return`.
- For every OTHER route, a signed-out visitor goes to OUR `/login?returnTo=…`, not the Base44 hosted page. If our page can't work for some reason, fall back to today's behaviour.
- Don't open anything else up. RLS, entity rules and the Private visibility setting stay exactly as they are. Members' data must still need a signed-in account.

## 3. Make sure sign-in actually works on a Private app
- Check that `base44.auth.loginViaEmailPassword` works from our page for an existing, invited user while the app is Private. If the platform blocks it, report exactly what error comes back, and keep the hosted page as the fallback for that case.
- The Nurse side: the `staffLookup` function must be callable without being signed in. Confirm it is, then sign in with the email and password.
- Keep Google sign-in on the Member side via `loginWithProvider`, if it works while Private.
- Registration stays as it is: invite-only while Private. Hide the "Need an account? Sign up" link while the app is Private, and show "Peoples is invite-only for now" instead.

## 4. Demo-friendly when someone is already signed in
- If someone who is already signed in opens `/login`, don't silently redirect them. Show a small card: "You're signed in as Miles Collier (miles@…)", with two buttons: "Continue to the app" and "Sign out and use a different account".
- On the Nurse side the second button reads "Sign out and sign in with a Nurse ID". It signs out WITHOUT bouncing to the Base44 page: use `base44.auth.logout()` with redirect to our `/login?as=nurse`, or clear the session locally and stay on our page.
- Add a link "Nurse sign-in" on Profile (admins only) that goes to `/login?as=nurse`, so the owner can reach it in one tap for demos.

## 5. Test and report
Test as far as you safely can: render `/login?as=nurse` signed out, and do a Nurse ID lookup for PN-XXXX. Don't change any passwords or create users.

Reply with:
- what you found in section 1;
- the files changed;
- whether the signed-out sign-in really works while Private.

Same ground rules: never edit the three VivaScore files.

# Show our own Member / Nurse sign-in page while the app stays Private

The app stays **Private**; it's a proof of concept and won't be released until next year. But the owner must be able to open and demo OUR sign-in page (the Member / Nurse switch with Nurse ID login) instead of Base44's hosted sign-in screen. Today, a signed-out visitor to `/login?as=nurse` is sent to the Base44 hosted page ("Welcome to Peoples", with the Google/Microsoft/Facebook/Apple buttons).

## 1. Find out where that redirect happens and report it
Most likely AuthContext / `App.jsx` calls `navigateToLogin()` / `redirectToLogin()` when the public-settings check returns `auth_required`, or ProtectedRoute does. Tell me the file and line.


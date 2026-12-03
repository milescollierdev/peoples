# Batch D: low-data mode and languages

The same ground rules apply. Never edit the three VivaScore files. The VivaScore scan page itself stays in its own language setting; leave it alone.

## 1. Low-data mode

Profile gets a setting "Save data (low-data mode)":
- Store it on the User record as `low_data` and mirror it to localStorage for instant start-up.
- Turn it ON automatically on first load if `navigator.connection?.saveData` is true or `effectiveType` is `2g`/`slow-2g`, then show a small toast: "Low-data mode is on. You can change it in Profile."

When it is ON:
- Use no decorative images or illustrations. Use text and icons only (lucide icons are fine), and no animations or transitions.
- The trends charts load only when the member taps "Show chart".
- Nurse/member video starts as audio only, with a "Turn on video" button. If Batch C's Daily is active, set its video off at join.
- Polling intervals are doubled. Never go faster than 20 seconds for member screens.
- Show a tiny "Low-data" pill in the header so people know why things look plainer.

Also, always:
- lazy-load routes (`React.lazy`), so members don't download the nurse portal, admin pages or legal pages until they open them;
- serve images with explicit width/height and `loading="lazy"`.

## 2. Languages: English, isiZulu, isiXhosa, Afrikaans, Sesotho

Add a small i18n layer, `src/lib/i18n.js`:
- `t(key, vars)`;
- a `useT()` hook;
- dictionaries in `src/locales/en.js`, `zu.js`, `xh.js`, `af.js`, `st.js`.

English is the source and the fallback for any missing key.

Language picker:
- on the first onboarding slide (top left);
- in Profile.

Store the choice on the User (`language`) and in localStorage. The default comes from `navigator.language` if it matches, otherwise English. Set `<html lang>` to match.

Translate the member-facing app shell and the most important flows:
- bottom navigation;
- onboarding slides;
- Home cards and "Your next step";
- buttons such as Next, Skip, Continue, Try again and Cancel;
- the Emergency sheet (in full — this one matters most);
- the consent screen summary and tick boxes;
- the consult waiting screen and "Your nurse is ready";
- error and empty states;
- the reminders UI.

Leave these in English for now:
- the nurse portal;
- the admin pages;
- the legal pages (with a note at the top in the chosen language: "The full Privacy policy and Terms are currently in English.");
- health data labels coming from VivaScore.

Quality:
- Write natural, plain translations.
- Put a comment at the top of each non-English file: `// Machine-drafted — must be checked by a native speaker before launch.`
- Add an AppSwitch `extra_languages`.
  - Label: "Show isiZulu, isiXhosa, Afrikaans and Sesotho".
  - Description: "Turn on once a native speaker has checked the translations."
  - Default: ON in preview so the owner can review them, but the picker must show only English when it is OFF.
- Emergency numbers and phone links are never translated or changed.

## 3. Reply with
- the files created or changed;
- the screens that are translated;
- confirmation that the three VivaScore files were not modified.

## 4. Extra (from the Batch C report): memberships must be created server-side only

Right now the member's own browser writes the new Membership row. Batch C does this on return from PayFast, and the no-payment test path does it too. That means a member could create a membership without paying. Fix it like this:
- Add a `user_id` field to Membership if it doesn't have one. Fill it in for existing rows from `created_by_id`.
- Set Membership RLS to: read if `created_by_id` = user OR `data.user_id` = user OR admin; create/update/delete admin only.
- Make every membership create or extend go through a function with the service role. Always set `user_id`.
  - `payfastItn`: creates or extends the membership on a verified payment. The return page only polls `payfastStatus`; the browser never writes the membership.
  - New function `subscribeWithoutPayment`: does what the current no-payment path does, but ONLY while the `plans_without_payment` switch is ON, checked on the server. It refuses otherwise.
  - Trials and anything else that creates a Membership must also use the service role.
- Update every Membership read in the app (membership.js, Plans, PaymentWall, Home etc.) so it still finds the member's rows, by `user_id` or `created_by_id`.
- Test it live once with your own admin account if that is safe, and report the results.

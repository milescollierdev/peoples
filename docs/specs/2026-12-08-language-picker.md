# Language picker on the sign-in pages, and on Profile

## Goal
People must be able to choose their language **before** they sign in, from a small, quiet control on every sign-in page, and change it again later from Profile. It must look like it has always been part of Peoples: same fonts, colours, radius and spacing as the rest of the app. Nothing loud, no flags.

## What already exists (reuse it, don't rebuild it)
- `src/lib/i18n.js`: `LANGUAGES` (en, zu, xh, sn, af), `useT`, `languageName`, `profileLanguage`, `suggestedLanguage`, the stored-language read/write and the listeners that re-render the app when the language changes.
- `src/components/i18n/LanguageSheet.jsx`: the bottom sheet that lists the languages (used on Profile).
- `src/components/i18n/LanguagePicker.jsx` (onboarding), gated by the `extra_languages` switch.
- Profile already has a Language row that opens `LanguageSheet`.

Use these. Do not add a second language system, a second list of languages or a second storage key.

## 1. Sign-in pages: a subtle "Language" control
Add it once, in `src/components/AuthLayout.jsx`, so every page that uses AuthLayout gets it. Check each of these and make sure the control shows on all of them (add AuthLayout or the control directly where a page doesn't use AuthLayout):
Login (member and nurse tabs), Register, ForgotPassword, ResetPassword, Mfa, Welcome, OAuthConsent.

**Look**
- Top-right corner of the page, above the logo, aligned to the same max-w-md column as the form. On small phones it must not overlap the logo.
- A small pill-shaped text button: a thin globe icon (lucide `Globe`, 14px) + the current language's own name, e.g. "English", "isiZulu", "isiXhosa", "chiShona", "Afrikaans", + a small chevron-down (12px).
- 13px, font-medium, `text-zinc-500`, transparent background, `rounded-full`, px-3 py-1.5; hover/focus `bg-zinc-100 text-zinc-700`. Visible focus ring like the app's other buttons.
- `aria-label` = translated "Choose language" (for example "Choose language · English").
- Tapping it opens the existing `LanguageSheet` (same sheet as Profile), with the sheet title translated as "Choose your language". Each option shows the language's own name, with the current one ticked.

**Behaviour**
- Picking a language switches every word on the page immediately, without a reload, and closes the sheet.
- The choice is remembered on that device (the existing stored-language key), so it is still chosen after a refresh or when moving between Login → Register → Forgot password.
- When the person then signs in or registers, if they picked a language on the sign-in pages, save it to their profile (`preferred_language`). If they did not pick one here, keep using the language already saved on their profile, as today.
- Only show the control when the `extra_languages` switch is on (as the onboarding picker does). Do not change any AppSwitch value.

## 2. Translate the sign-in pages
Right now the sign-in screens are English only (`SignInPanel`, `MemberSignIn`, `NurseSignIn`, `NsfasSignInSheet`, `AuthLayout` titles/subtitles, Register, ForgotPassword, ResetPassword, Mfa, Welcome, OAuthConsent). Move every visible string on these screens into the locale files under a new `auth` section, with all five languages filled in: titles, subtitles, field labels, placeholders, buttons, links, helper text, validation and error messages, "or continue with" lines, the NSFAS sheet, the MFA code screen, and the password rules.
- Keep the app's existing tone: warm, plain and short.
- Translations must be natural everyday language, not word-for-word. Keep "Peoples", "Google", "NSFAS" and email addresses as they are.
- Error messages come from the same keys whatever the language; never show raw error text (as ErrorState already does).
- If a key is missing in a language, fall back to English (as `useT` does) rather than showing the key.

## 3. Profile: change language when signed in
Keep the existing Language row on Profile, and check that:
- It sits in the main settings list where people will see it (not hidden behind another menu), labelled "Language" with the current language's own name on the right and a chevron, styled exactly like the rows around it.
- It opens the same `LanguageSheet`.
- Choosing a language changes the whole app straight away (all pages, the bottom navigation, toasts), saves it to `preferred_language`, and shows a short toast in the **new** language, for example "Language changed to isiZulu".
- It follows the `extra_languages` switch, as it does today.

## Don't touch
- `base44/functions/vivascore/entry.ts`, `src/components/health/VivaScoreStep.jsx`, `src/pages/HealthScanReturn.jsx`, `src/components/health/scanStrings.js` (or wherever these four live). Do not edit them in any way.
- No AppSwitch values, no entity schema changes beyond what already exists, no deleted records.
- Don't add Sesotho (`st`) to the offered list; keep the five languages as they are.

## When you're done, tell me
1. Which files you changed.
2. Which sign-in pages now show the control (and any that couldn't, and why).
3. How many `auth` strings you added per language.
4. Confirm the four VivaScore files were not modified and no switch values changed.

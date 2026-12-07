# Languages: five South African options, one-time picker, Profile setting

The owner wants exactly these five languages, in this order:

| Order | Code | Name shown in the picker (its own name) | Small label underneath |
|---|---|---|---|
| 1 | zu | isiZulu | Zulu |
| 2 | xh | isiXhosa | Xhosa |
| 3 | sn | chiShona | Shona |
| 4 | en | English | English (South Africa) |
| 5 | af | Afrikaans | Afrikaans |

English means South African English (keep the existing SA English rules for the chatbot and copy).

## 1. Reuse what exists
- The app already has `src/lib/i18n.js`, `src/locales/*` and the `extra_languages` AppSwitch. Build on these. Do not start a second translation system.
- The picker and the Profile setting must list only the five languages above. Remove any other language from the list. You may leave unused locale files in place, but do not show them.
- `extra_languages` stays the on/off gate. When it is off, the app is English only and the picker is not shown. It is on now.
- Fallback: if a string has no translation, show the English string. Never show a raw key such as `profile.title`.

## 2. One-time language picker (first visit, before sign-in)
- Before anything else, check for a saved language choice:
  1. The signed-in user's `preferred_language`, if signed in.
  2. Otherwise browser storage key `peoples.lang`. Wrap every read and write in try/catch, because storage can be blocked.
- If neither is set, show a full-screen "Choose your language" screen before the sign-in page:
  - Use the Peoples logo, the five options as large tappable cards in the order above, and a Continue button.
  - Show the heading in all five languages so anyone can read it, e.g. "Khetha ulimi · Khetha ulwimi · Sarudza mutauro · Choose your language · Kies jou taal". Check these phrases as part of the translation work.
  - Preselect English if the browser language is English or unknown. Preselect Afrikaans if the browser language starts with `af`, isiZulu if `zu`, isiXhosa if `xh`, chiShona if `sn`.
- On Continue:
  - Save to `peoples.lang` and apply the language at once.
  - Go on to `/sign-in` (keep any `?as=nurse` or return path the visitor came with).
- Show it only once per device:
  - After a choice is saved, never show it again on that device.
  - A signed-in user whose profile already has `preferred_language` never sees it, on any device.
- The picker must also cover our own `/sign-in` page (Member and Nurse tabs) and signed-in users who have never chosen.
- Note: Base44's own "Welcome to Peoples" platform login page (shown while the app is Private) is outside our code. Do not try to change it.

## 3. Saving to the account
- Add `preferred_language` (string, one of `zu`, `xh`, `sn`, `en`, `af`) to the user's own profile record.
  - Users may read and update only their own value. Keep the existing RLS pattern.
- After sign-in:
  - If the profile has no `preferred_language` but `peoples.lang` is set, copy it to the profile.
  - If the profile has one, it wins, and update `peoples.lang` to match.
- Nurses: store the same field on their own record and apply it in the nurse portal.

## 4. Change language in Profile
- Member Profile page: add a "Language" row in the settings area.
  - Tapping it opens the same five options, with a tick on the current one.
  - Changing it applies at once with no reload, saves to the profile and updates `peoples.lang`.
  - Show a short toast in the new language, e.g. "Language changed".
- Nurse portal: add the same Language option in the nurse's account or settings menu.

## 5. What gets translated
- All member-facing screens: navigation, home, booking, visits, cards, Profile, plans, chatbot UI, health score labels, errors, toasts and empty states.
- The nurse portal screens.
- Chatbot replies: tell the model to reply in the user's chosen language. For `en`, keep South African English. If the user writes in a different language, reply in the language they wrote in.
- Consent and legal text (POPIA consent, wearable data consent, terms, privacy notice):
  - Show the translated version.
  - Add a line under it, in that language, saying the English version is the binding version, with a "Read in English" link that shows the English text.
  - Keep consent records exactly as they are (what was agreed and when). Also record which language was shown.
- Emails stay English for now. Do not change the email templates.
- Admin-only pages stay English.
- Translations: write natural, plain, everyday wording, not word-for-word. Keep medical words simple. Add a comment at the top of each new locale file: `// Draft translation: needs review by a first-language speaker before launch.`

## 6. Do not touch
Do not edit these files in any way:
- `base44/functions/vivascore/entry.ts`
- `src/components/health/VivaScoreStep.jsx`
- `src/pages/HealthScanReturn.jsx`

If those files contain user-facing text that should be translated, list the strings in your reply. The owner's developer will wire them up.

Do not change any AppSwitch values. Do not delete any records.

## 7. When done, reply with
- The files you changed or added.
- How the first-visit check decides whether to show the picker.
- Any screens or strings still in English only.

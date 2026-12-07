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


# Branded emails that look and feel like the Peoples app + final "HealthVerify" clean-up

## 1. Last "HealthVerify" mention

The only remaining mention is a code comment in `base44/functions/vivascore/entry.ts`. As the owner of that file, I'm supplying the updated version (vivascore-entry.ts.txt). Replace the ENTIRE file contents with it, byte for byte. The only change is that comment line (590). Don't touch any other VivaScore file.

Then search everything once more, case-insensitive, for "healthverify", "health verify" and "health-verify": code, entities, functions, locales, public/, manifest, index.html, email text, toasts and alt text. Change any hit to "Peoples". Keep entity names, routes and URLs as they are.


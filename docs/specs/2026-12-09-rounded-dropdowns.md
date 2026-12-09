# Rounded dropdowns instead of the browser's boxy select

On the nurse **Formulary** page, the formulary switcher ("BonCap Chronic Medicine Formulary June 2026 · chronic 2026 · 2010 medicines") is a native `<select>`. When it opens, the browser draws a square, boxy list with sharp corners, a thin grey border and a hard bright-blue highlight bar. It looks out of place next to the app's soft, rounded cards.

## Change
1. Build one shared **rounded dropdown** component (e.g. `components/ui/RoundedSelect.jsx`, or restyle the existing shadcn `Select` if that's what the app already has) and use it for the formulary switcher:
   - **Trigger:** same look as today's closed field (rounded pill / `rounded-2xl`, soft border, chevron).
   - **Open menu:** a floating panel just below the trigger, the same width, with `rounded-2xl` corners, a soft shadow, 6–8 px inner padding and a small gap from the trigger. No hard outline.
   - **Options:** each one a rounded row (`rounded-xl`), comfortable height (44 px or more), the formulary name in normal weight with the details ("chronic 2026 · 2010 medicines") as smaller grey text on the same or second line. Hover/focus is a soft light-blue tint (the brand blue at roughly 8–12% opacity), not a solid blue bar. The selected option shows a small check mark in brand blue.
   - Smooth open/close (fade + slight scale, ~150 ms). Closes on outside click and Escape.
   - Fully keyboard and screen-reader accessible (arrow keys, Enter, Escape, `role="listbox"` / `aria-selected`), and it works with touch on phones.
2. Use the same component for **every other native `<select>`** in the nurse portal and the member app (e.g. language pickers that are selects, filters, form dropdowns), so all dropdowns look the same. Keep each one's options, values and behaviour exactly as they are. This is visual only.
3. While you're there, check that the formulary page's cards, chips and search box all use the same corner radius family (`rounded-2xl` for cards and fields, `rounded-full` for chips and pills), so nothing looks square.

## Rules
- Visual only: no changes to data, filters, the formulary import or the prescribing flow.
- Don't edit `base44/functions/vivascore/entry.ts`, `src/components/health/VivaScoreStep.jsx`, `src/pages/HealthScanReturn.jsx` or `src/components/health/scanStrings.js`. If a select lives in one of them, leave it and tell me.
- No AppSwitch changes, no record changes.

## Report back
The component you built or restyled, every place it now replaces a native select, and anything you left as it was.

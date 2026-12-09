# Formulary: make every condition / body system a dropdown

On the nurse **Formulary** page, the top-level groups are currently plain headings, with all of their drug-class cards always shown underneath. In the Chronic list these are the conditions ("ADDISON'S DISEASE", "ASTHMA", …); in the Acute list, the body systems ("ALIMENTARY TRACT AND METABOLISM", …). That makes a very long page.

## Change (both formularies, Acute and Chronic)
Make each top-level group a **collapsible dropdown**, one level above the existing drug-class dropdowns:

1. **Group row:** a rounded card (same style as the class cards, `rounded-2xl`) showing the group name in normal case (e.g. "Addison's disease", not all caps), with a small summary line underneath, e.g. "1 drug class · 2 medicines", and a chevron on the right. **Collapsed by default.**
2. **Click / tap the group** to open it. Inside, slightly indented, show its drug-class cards exactly as today (e.g. "Oral Corticosteroids · 2 medicines · 2 ingredients"). These stay collapsed until tapped, and inside them the ingredients and products work as now. So the path is: **Addison's disease → Oral Corticosteroids → ingredient → products.**
3. Opening one group doesn't close the others. Smooth open/close animation (~150 ms). The whole row is the tap target (44 px or more), keyboard accessible (Enter/Space), with `aria-expanded`.
4. **Expand all / Collapse all:** the existing "Expand all" link opens all groups and their classes; it then switches to "Collapse all".
5. **Filter chips:** picking a condition or body system chip (e.g. "Asthma") shows only that group and opens it automatically. "All conditions" / "All systems" goes back to the full list, all collapsed.
6. **Search:** while the search box has text, automatically open every group and class that contains a match (as search does today), so results are never hidden. Clearing the search returns to everything collapsed.
7. Keep the count on the right of each group header, and the "x of y medicines" line.
8. The side sheet that opens from "Check formulary" while prescribing should use the same collapsible groups.

## Rules
- Display only. No changes to formulary data, import, search logic or the prescribing flow.
- Don't edit `base44/functions/vivascore/entry.ts`, `src/components/health/VivaScoreStep.jsx`, `src/pages/HealthScanReturn.jsx` or `src/components/health/scanStrings.js`.
- No AppSwitch changes, no record changes.

## Report back
What you changed, and what a nurse sees when she opens the BonCap Chronic list and taps "Addison's disease", then when she opens the Acute list and taps "Alimentary tract and metabolism".

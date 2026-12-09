# Add the BonCap Chronic formulary

The attached `bonitas-boncap-chronic-2026.json` is the **Bonitas BonCap Chronic Medicine Formulary, June 2026**: 2,010 entries, 30 conditions, 68 drug classes, 184 ingredient subsections. It's in the same JSON shape as the Acute one (`{formulary:{...}, items:[...]}`), with `type: "chronic"`.

## 1. Import it
Use the existing admin import function (the one behind **Admin → Formularies → Import formulary**). Don't create new entities. Leave the BonCore Acute 2027 formulary exactly as it is. Report the counts: 1 formulary, 2,010 items, 30 conditions (in `body_system`), 68 classes, 184 subsections.

## 2. Show chronic formularies properly in the nurse Formulary page
The chronic file is grouped by **condition** instead of body system. The condition is stored in `body_system`, so the data needs no changes, only the labels and filters. When the selected formulary's `type` is `chronic`:
- Call the top level **Condition** wherever the page says "Body system" (filter chips, headings, search results). For example: Asthma → Short acting inhaled B2 agonists → Salbutamol → products.
- The filter chips list the 30 conditions in the order they appear in the file (`sort_order`), not alphabetically.
- Hide the **Schedule** filter and the ATC code when the formulary has none (the chronic file has no schedule or ATC columns). Keep both for the Acute formulary.
- Show each product's **comments** in its row (e.g. "PCOS", "Consumables (only for patients on insulin)", and the Depression R160-a-month limit). In the chronic file these comments carry funding rules, so they must be visible without clicking.
- Show the formulary's `rules_note` as a collapsible "Scheme rules" box at the top of the list. It holds the scheme's notes, e.g. "Chronic Renal Disease: For diuretics and antihypertensives, refer to Hypertension".
- The same medicine (same NAPPI) appears under several conditions (2,010 rows, 949 distinct NAPPI codes). This is intended: keep every row, and group search results by condition.
- The formulary switcher shows both: **BonCore Acute 2027** and **BonCap Chronic June 2026**.

## 3. "On formulary" check on the prescribing screen
This stays **information only**. It must never change, block or substitute a nurse's prescription.
- Check the prescribed medicine against **all active formularies**. Show which ones list it, e.g. "On BonCore Acute 2027" and/or "On BonCap Chronic 2026 (Hypertension)". If none list it, show "Not on formulary".
- Before changing anything, tell me how the check currently picks the formulary.

## Rules
- Do not edit `base44/functions/vivascore/entry.ts`, `src/components/health/VivaScoreStep.jsx`, `src/pages/HealthScanReturn.jsx` or `src/components/health/scanStrings.js`.
- No AppSwitch changes and no deletions.
- When you're done, tell me: the import counts, the files you changed, and what a nurse sees when they open the Chronic formulary and expand Asthma.

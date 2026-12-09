# 0. Fix first: never change a nurse's prescription automatically

Your last change says "an unacknowledged anti-inflammatory is substituted with Paracetamol". **Remove that.** The app must never swap, add or remove a medicine on its own; only the nurse decides. Keep the amber warning with its reasons; the nurse either acknowledges it (recorded as `nsaid_warning_acknowledged: true`) or edits the prescription herself. If she hasn't acknowledged it, the visit can't be closed until she does (or removes the item herself). Nothing is substituted.

# 1. Medical-aid formularies in the database, browsable on the nurse side

The attached `bonitas-boncore-acute-2027.json` is the **Bonitas BonCore Acute Formulary 2027** (1,168 medicines), already cleaned from the scheme's spreadsheet. A **Chronic** formulary will follow, so build this for more than one formulary.

## Entities
**Formulary**: name, scheme ("Bonitas"), option ("BonCore"), type (`acute` | `chronic`), year, rules_note (long text), source_file, item_count, is_active, imported_at.

**FormularyItem**: formulary_id, sort_order, body_system, therapeutic_class, active_ingredient, nappi_code (text, not unique — the source has 5 repeated codes), atc_code, drug_name, strength, strength_as_listed, dosage_form_code, dosage_form (may be empty; then show the code), schedule (S0–S6 / NA), comments.

Access: nurses and admins can read; only admins can create/update/delete. Members can't see these.

## Load the data
Create an admin-only backend function that imports a formulary from this JSON shape (`{formulary:{...}, items:[...]}`): it creates the Formulary row, then inserts the items in batches. Run it once with the attached file and report the counts. Re-importing the same scheme/option/type/year must **replace** that formulary's items (not duplicate them).

Also add an **Admin → Formularies** page listing each formulary (name, type, year, item count, imported date, active on/off) with an "Import formulary" button that accepts the same JSON file, so the Chronic one can be added later the same way.

## Nurse view: "Formulary"
Add a **Formulary** item to the nurse portal navigation, and a "Check formulary" link inside the nurse's prescribing screen that opens the same view in a side sheet.

Layout (nurse portal style; same fonts, colours, radius as the rest of Peoples):
- **Top:** a switcher for the formulary (BonCore Acute 2027; Chronic later), a search box (searches drug name, active ingredient, NAPPI code and ATC code as you type), and filter chips for body system (Alimentary tract, Cardiovascular, Respiratory, …: 13 of them) plus a schedule filter.
- **Main sections = therapeutic class** (e.g. **Antiemetics and antinauseants**, Antacids, ACE inhibitors…: 95 of them), grouped under their body system heading. Each section row shows the name and the number of medicines, and is collapsed by default.
- **Tap a section → its subsections = active ingredient** (e.g. under Antiemetics: **Ondansetron (8)**). Collapsed by default.
- **Tap a subsection → the medicines**, one row each: drug name (bold), strength, dosage form, schedule badge (S0–S6), NAPPI code (small, with a copy button), ATC code (small), comments if any.
- Expand/collapse with a chevron and a smooth animation; "Expand all / Collapse all" link. While searching, auto-expand the sections that contain matches and highlight the match.
- Show the scheme's rules note in a small collapsible "Formulary rules" box at the top: *"Reimbursement … subject to the acute medicine benefit rules and DSP rules. No MRPL applies. Any item or NAPPI code not listed on this formulary is an exclusion…"*
- In the prescribing screen, when a nurse adds a medicine, show a small badge "On BonCore Acute formulary" / "Not on formulary" by matching the active ingredient and strength (case-insensitive). It's information only; never block.

Fast on a phone: load a formulary's items once and filter in the browser; virtualise long lists if needed.

## Rules
- Don't touch: `base44/functions/vivascore/entry.ts`, `src/components/health/VivaScoreStep.jsx`, `src/pages/HealthScanReturn.jsx`, `src/components/health/scanStrings.js`.
- No AppSwitch value changes, no deleted records.
- The formulary screens are nurse/admin screens; keep them in English like the rest of the nurse portal.

## Report back
1. Item 0 done (no automatic substitution anywhere).
2. Entities created; import result: 1 formulary, 1,168 items, 13 body systems, 95 therapeutic classes, 257 ingredient subsections (tell me your actual counts).
3. Files changed; where the nurse finds the Formulary.
4. Confirm the four VivaScore files and switch values are unchanged.

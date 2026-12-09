# Formularies

Medical-aid medicine lists that nurses browse in the nurse portal (**Formulary**), and that the prescribing screen checks against ("On formulary" / "Not on formulary", information only).

| File | What it is |
|---|---|
| `bonitas-boncore-acute-2027.json` | Bonitas BonCore Acute Formulary 2027: 1,168 medicines, 13 body systems, 95 sections, 257 subsections. Loaded into Peoples on 9 Dec 2026. |
| `bonitas-boncap-chronic-2026.json` | Bonitas BonCap Chronic Medicine Formulary, June 2026: 2,010 entries (949 distinct NAPPI codes, because a medicine appears under every condition it treats), 30 conditions, 68 classes, 184 subsections. Sent to Peoples on 9 Dec 2026. |
| `convert-formulary.py` | Turns a scheme's spreadsheet (Bonitas layout) into that JSON. |
| `load-formularies.ps1` | Windows: loads every `.json` in this folder into the local database (asks for the postgres password once), then gives Claude's read-only login access. Use this to see the formularies in pgAdmin 4. |
| `formulary.sql` | Creates the `formulary` / `formulary_item` tables in the local PostgreSQL copy and loads a JSON file. Re-loading the same scheme/option/type/year replaces it. |

## Browsing structure
Acute: body system. Chronic: **condition** (e.g. *Asthma*), stored in the same `body_system` column.
Body system / condition (e.g. *Alimentary tract and metabolism*) → **section** = therapeutic class (e.g. *Antiemetics and antinauseants*) → **subsection** = active ingredient (e.g. *Ondansetron*) → products (name, strength, form, schedule, NAPPI, ATC).

## Adding a new formulary
The converter reads both Bonitas layouts (Acute with ATC/Schedule columns; Chronic with condition headings) by their column names.
```
pip install openpyxl
python convert-formulary.py BonCap_Chronic_Medicine_Formulary_June_2026.xlsx --scheme Bonitas --option BonCap --type chronic --year 2026 --name "BonCap Chronic Medicine Formulary June 2026"
```
Then in Peoples: **Admin → Formularies → Import formulary** and choose the JSON. Locally (pgAdmin 4): right-click `load-formularies.ps1` → Run with PowerShell, or
```
psql -h localhost -U postgres -d peoples -v WINDOWS=1 -v file=bonitas-boncap-chronic-2026.json -f formulary.sql
```

## Known problems in the Bonitas Acute source file (kept as published)
- 45 strengths are stored as decimals ("0.01" = 1%); shown as %, with the original in `strength_as_listed`.
- Some rows don't match, e.g. "NASAL WASHING SALT" listed with active ingredient Cyclopentolate.
- 5 NAPPI codes appear twice, so `nappi_code` is not unique.

## Notes on the BonCap Chronic source file
- Strengths like ".1MG" are shown as "0.1MG"; 4 eye-drop strengths stored as decimals are shown as % (e.g. 0.005 → 0.5%).
- Two free-text notes under Chronic Renal Disease (Blood Products Benefit; "refer to Hypertension") are kept in `rules_note`.
- The Depression heading carries a funding limit (Non-PMB, R160 per beneficiary per month); it is copied into each Depression item's `comments`.
- The converter now also names forms INJ, NED, SNG, PAD, STR, SLT, TABS, VAC, SUR, IMP and ZZZ. Re-converting the Acute file would fill in 9 form names that are blank in the copy loaded into the app (5 implants, 2 sublingual tablets, 2 vaccines); nothing else changes.

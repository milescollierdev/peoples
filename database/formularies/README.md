# Formularies

Medical-aid medicine lists that nurses browse in the nurse portal (**Formulary**), and that the prescribing screen checks against ("On formulary" / "Not on formulary", information only).

| File | What it is |
|---|---|
| `bonitas-boncore-acute-2027.json` | Bonitas BonCore Acute Formulary 2027: 1,168 medicines, 13 body systems, 95 sections, 257 subsections. Loaded into Peoples on 9 Dec 2026. |
| `convert-formulary.py` | Turns a scheme's spreadsheet (Bonitas layout) into that JSON. |
| `formulary.sql` | Creates the `formulary` / `formulary_item` tables in the local PostgreSQL copy and loads a JSON file. Re-loading the same scheme/option/type/year replaces it. |

## Browsing structure
Body system (e.g. *Alimentary tract and metabolism*) → **section** = therapeutic class (e.g. *Antiemetics and antinauseants*) → **subsection** = active ingredient (e.g. *Ondansetron*) → products (name, strength, form, schedule, NAPPI, ATC).

## Adding a new formulary (e.g. the Chronic one)
```
pip install openpyxl
python convert-formulary.py BONITAS_2027_BONCORE_CHRONIC_FORMULARY.xlsx --scheme Bonitas --option BonCore --type chronic --year 2027
```
Then in Peoples: **Admin → Formularies → Import formulary** and choose the JSON. Locally:
```
psql -h localhost -U postgres -d peoples -v WINDOWS=1 -v file=bonitas-boncore-chronic-2027.json -f formulary.sql
```

## Known problems in the Bonitas Acute source file (kept as published)
- 45 strengths are stored as decimals ("0.01" = 1%); shown as %, with the original in `strength_as_listed`.
- Some rows don't match, e.g. "NASAL WASHING SALT" listed with active ingredient Cyclopentolate.
- 5 NAPPI codes appear twice, so `nappi_code` is not unique.

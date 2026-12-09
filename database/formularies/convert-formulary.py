"""Convert a medical-aid formulary spreadsheet (Bonitas layout) into the JSON
that Peoples imports (Admin > Formularies > Import, or formulary.sql locally).

Layout expected: a header row "Nappi code | ATC Code | Drug Name | Active Ingredient |
Strength | Dosage Form | Schedule | Comments"; heading rows have only a Drug Name.
Body-system headings are the 14 ATC anatomical main groups (dark orange fill in the
Bonitas file); every other heading is a therapeutic class.

  python convert-formulary.py FILE.xlsx --scheme Bonitas --option BonCore --type acute --year 2027
"""
import argparse, json, re, sys
import openpyxl

ATC_GROUPS = {
    "alimentary tract and metabolism", "blood and blood forming organs", "cardiovascular system",
    "dermatologicals", "genito-urinary system and sex hormones",
    "systemic hormonal preparations, excl. sex hormones and insulins", "systemic hormonal preparations",
    "anti-infectives for systemic use", "antineoplastic and immunomodulating agents",
    "musculo-skeletal system", "nervous system", "antiparasitic products",
    "antiparasitic products, insecticides and repellents", "respiratory system", "sensory organs", "various",
}
FORMS = {"TAB": "Tablet", "CAP": "Capsule", "SYR": "Syrup", "SUS": "Suspension", "OPD": "Eye drops",
         "SRT": "Slow-release tablet", "CRE": "Cream", "INH": "Inhaler", "DSP": "Orodispersible tablet",
         "ECT": "Enteric-coated tablet", "OIN": "Ointment", "SAC": "Sachet", "CHU": "Chewable tablet",
         "LOT": "Lotion", "EFT": "Effervescent tablet", "SRC": "Slow-release capsule", "VCR": "Vaginal cream",
         "NAS": "Nasal spray", "SUP": "Suppository", "SOL": "Solution", "SLN": "Solution", "JEL": "Gel",
         "LOZ": "Lozenge", "ENE": "Enema", "DRP": "Drops", "NEB": "Nebuliser solution", "EYO": "Eye ointment",
         "LIQ": "Liquid", "PDR": "Powder", "SPR": "Spray", "MOW": "Mouthwash", "SHA": "Shampoo", "INF": "Infusion"}
BODY_FILL = "FFE97132"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("xlsx"); ap.add_argument("--scheme", required=True); ap.add_argument("--option", required=True)
    ap.add_argument("--type", required=True, choices=["acute", "chronic"]); ap.add_argument("--year", type=int, required=True)
    ap.add_argument("--name"); ap.add_argument("-o", "--out")
    a = ap.parse_args()

    ws = openpyxl.load_workbook(a.xlsx).active
    header = next(r[0].row for r in ws.iter_rows() if str(r[0].value or "").strip().lower().startswith("nappi"))
    note = next((str(r[0].value) for r in ws.iter_rows(max_row=header) if r[0].value and len(str(r[0].value)) > 80), None)

    items, body, cls, fixed = [], None, None, 0
    for row in ws.iter_rows(min_row=header + 1):
        v = [c.value for c in row[:8]] + [None] * (8 - len(row[:8]))
        if v[0] is None and v[2]:
            title = str(v[2]).strip()
            fill = row[2].fill.fgColor.rgb if row[2].fill and row[2].fill.fill_type else None
            if fill == BODY_FILL or title.lower() in ATC_GROUPS:
                body, cls = title, None
            else:
                cls = title
            continue
        if not v[0]:
            continue
        s = None if v[4] is None else str(v[4]).strip()
        shown = s
        if s and re.fullmatch(r"0?\.\d+", s):          # 0.01 in the sheet means 1%
            shown = ("%g" % round(float(s) * 100, 4)) + "%"; fixed += 1
        code = (v[5] or "").strip() or None
        items.append({"sort_order": len(items) + 1, "body_system": body, "therapeutic_class": cls,
                      "active_ingredient": (v[3] or "").strip() or None, "nappi_code": str(v[0]).strip(),
                      "atc_code": (v[1] or "").strip() or None, "drug_name": str(v[2] or "").strip(),
                      "strength": shown, "strength_as_listed": s, "dosage_form_code": code,
                      "dosage_form": FORMS.get(code or ""), "schedule": (v[6] or "").strip() or None,
                      "comments": v[7] or None})

    missing = [i for i in items if not i["body_system"] or not i["therapeutic_class"]]
    if missing:
        sys.exit(f"{len(missing)} items have no section heading above them; check the layout.")
    name = a.name or f"{a.option} {a.type.capitalize()} Formulary"
    doc = {"formulary": {"name": name, "scheme": a.scheme, "option": a.option, "type": a.type, "year": a.year,
                         "rules_note": note, "source_file": a.xlsx.replace("\\", "/").split("/")[-1]}, "items": items}
    out = a.out or f"{a.scheme}-{a.option}-{a.type}-{a.year}.json".lower()
    with open(out, "w", encoding="utf-8") as fh:
        json.dump(doc, fh, ensure_ascii=False, separators=(",", ":"))
    print(f"{out}: {len(items)} items, {len({i['body_system'] for i in items})} body systems, "
          f"{len({i['therapeutic_class'] for i in items})} sections, "
          f"{len({(i['therapeutic_class'], i['active_ingredient']) for i in items})} subsections; "
          f"{fixed} decimal strengths shown as %")


if __name__ == "__main__":
    main()

"""Convert a medical-aid formulary spreadsheet (Bonitas layout) into the JSON
that Peoples imports (Admin > Formularies > Import, or formulary.sql locally).

Two Bonitas layouts are understood; columns are found by their header names.
- Acute: "Nappi code | ATC Code | Drug Name | Active Ingredient | Strength | Dosage Form |
  Schedule | Comments". Body-system headings are the ATC anatomical main groups (dark orange
  fill); every other heading is a therapeutic class.
- Chronic: "Nappi code | Drug Name | Active Ingredient | Strength | Drug Form | Comments".
  Condition headings (e.g. Asthma) have a solid fill and take the body_system slot; other
  headings are therapeutic classes. Free-text notes in the Nappi column (e.g. "For diuretics,
  refer to Hypertension") are kept in rules_note, and a condition heading's bracketed note
  (e.g. the Depression R160 limit) is moved to each of its items' comments.
Heading rows have only a Drug Name.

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
         "LIQ": "Liquid", "PDR": "Powder", "SPR": "Spray", "MOW": "Mouthwash", "SHA": "Shampoo", "INF": "Infusion",
         "INJ": "Injection", "NED": "Needle", "SNG": "Syringe / pen needle", "PAD": "Patch", "STR": "Test strip",
         "SLT": "Sublingual tablet", "TABS": "Tablet", "VAC": "Vaccine", "SUR": "Surgical item", "IMP": "Implant",
         "ZZZ": "Other"}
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

    names = [str(c.value or "").strip().lower() for c in ws[header]]
    def col(*keys):
        return next((i for i, n in enumerate(names) if any(n.startswith(k) for k in keys)), None)
    C = {"nappi": col("nappi"), "atc": col("atc"), "drug": col("drug name"), "ingr": col("active"),
         "strength": col("strength"), "form": col("dosage form", "drug form"), "sched": col("schedule"),
         "comments": col("comment")}
    chronic_layout = C["atc"] is None
    get = lambda v, k: None if C[k] is None or C[k] >= len(v) else v[C[k]]

    items, body, cls, fixed, notes, body_note = [], None, None, 0, [], None
    for row in ws.iter_rows(min_row=header + 1):
        v = [c.value for c in row]
        nappi, drug = get(v, "nappi"), get(v, "drug")
        if nappi is None and drug:
            title = str(drug).strip()
            cell = row[C["drug"]]
            solid = bool(cell.fill and cell.fill.fill_type == "solid")
            fill = cell.fill.fgColor.rgb if solid and isinstance(cell.fill.fgColor.rgb, str) else None
            is_body = (solid if chronic_layout else (fill == BODY_FILL or title.lower() in ATC_GROUPS))
            if is_body:
                m = re.match(r"^(.*?)\s*\((.*)\)\s*$", title)
                body, body_note, cls = (m.group(1).strip(), m.group(2).strip(), None) if m else (title, None, None)
                if body_note:   # "...allows for the below formulary items to be covered..." -> reads per item
                    body_note = re.sub(r"^Please note this ", "", body_note)
                    body_note = body_note.replace("the below formulary items", "this item")
                    body_note = body_note[0].upper() + body_note[1:]
            else:
                cls = title
            continue
        if not nappi:
            continue
        if not drug and not re.fullmatch(r"\d+", str(nappi).strip()):
            notes.append(f"{body}: {str(nappi).strip()}" if body else str(nappi).strip()); continue
        v = [nappi, get(v, "atc"), drug, get(v, "ingr"), get(v, "strength"), get(v, "form"), get(v, "sched"),
             get(v, "comments")]
        if body_note:
            v[7] = f"{v[7]} | {body_note}" if v[7] else body_note
        s = None if v[4] is None else str(v[4]).strip()
        shown = s
        if s and re.fullmatch(r"0?\.\d+", s):          # 0.01 in the sheet means 1%
            shown = ("%g" % round(float(s) * 100, 4)) + "%"; fixed += 1
        elif s and re.match(r"\.\d", s):               # ".1MG" means 0.1MG
            shown = "0" + s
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
                         "rules_note": "\n\n".join([note] + notes) if notes and note else (note or "\n\n".join(notes) or None), "source_file": a.xlsx.replace("\\", "/").split("/")[-1]}, "items": items}
    out = a.out or f"{a.scheme}-{a.option}-{a.type}-{a.year}.json".lower()
    with open(out, "w", encoding="utf-8") as fh:
        json.dump(doc, fh, ensure_ascii=False, separators=(",", ":"))
    print(f"{out}: {len(items)} items, {len({i['body_system'] for i in items})} body systems, "
          f"{len({i['therapeutic_class'] for i in items})} sections, "
          f"{len({(i['therapeutic_class'], i['active_ingredient']) for i in items})} subsections; "
          f"{fixed} decimal strengths shown as %; {len(notes)} notes kept in rules_note")


if __name__ == "__main__":
    main()

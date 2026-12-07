#!/usr/bin/env python3
"""Generate the ERD (Mermaid + Graphviz) from a live database built with schema.sql.

Usage: python3 gen_erd.py "<psql connection args>" <out_dir>
Reads the catalog through psql, so the diagram always matches the real schema.
"""
import subprocess, sys, json, os, html

PSQL = sys.argv[1] if len(sys.argv) > 1 else "-h /tmp -p 5433 -U postgres -d peoples_test"
OUT = sys.argv[2] if len(sys.argv) > 2 else "."

def q(sql):
    r = subprocess.run(f"psql {PSQL} -tA -v ON_ERROR_STOP=1", shell=True, input=sql + ";", capture_output=True, text=True)
    if r.returncode:
        raise SystemExit(r.stderr)
    return r.stdout.strip()

cols = json.loads(q("""
select json_agg(x order by x->>'t', (x->>'n')::int) from (
  select json_build_object('t', c.table_name, 'c', c.column_name, 'n', c.ordinal_position,
         'type', case when c.data_type = 'USER-DEFINED' then c.udt_name else c.data_type end,
         'null', c.is_nullable) x
  from information_schema.columns c where c.table_schema = 'peoples') s
""".replace("\n", " ")))
pks = json.loads(q("""
select json_agg(json_build_object('t', tc.table_name, 'c', kcu.column_name))
from information_schema.table_constraints tc
join information_schema.key_column_usage kcu on kcu.constraint_name = tc.constraint_name and kcu.table_schema = tc.table_schema
where tc.table_schema = 'peoples' and tc.constraint_type = 'PRIMARY KEY'
""".replace("\n", " ")))
fks = json.loads(q("""
select json_agg(json_build_object('t', cl.relname, 'c', a.attname, 'rt', rcl.relname, 'nn', a.attnotnull,
       'uq', exists (select 1 from pg_index i where i.indrelid = cl.oid and i.indisunique and i.indpred is null and i.indnkeyatts = 1 and i.indkey[0] = a.attnum)))
from pg_constraint con
join pg_class cl on cl.oid = con.conrelid
join pg_namespace ns on ns.oid = cl.relnamespace
join pg_class rcl on rcl.oid = con.confrelid
join pg_attribute a on a.attrelid = cl.oid and a.attnum = con.conkey[1]
where con.contype = 'f' and ns.nspname = 'peoples'
""".replace("\n", " ")))

pkset = {(p["t"], p["c"]) for p in pks}
fkset = {(f["t"], f["c"]) for f in fks}
tables = {}
for c in cols:
    tables.setdefault(c["t"], []).append(c)

GROUPS = [
    ("People and access", ["app_user", "member_profile", "address", "staff_member", "staff_shift", "sign_in_attempt"]),
    ("Plans and payments", ["health_plan", "health_plan_feature", "membership", "payment_method", "payment_intent"]),
    ("Face scan and symptoms", ["face_scan", "face_scan_result", "face_scan_observation", "face_scan_indicator",
                                "vivascore_profile", "vivascore_observation_cache", "symptom_session", "symptom_message",
                                "symptom_possible_condition", "symptom_red_flag"]),
    ("Consultations and care", ["consultation", "referral", "consult_message", "prescription", "prescription_item",
                                "sick_note", "visit_rating", "trial"]),
    ("Pharmacy and medicines", ["medicine_order", "medicine_order_event", "medication_reminder",
                                "medication_reminder_time", "medication_dose_log"]),
    ("Privacy, audit and settings", ["consent_record", "data_request", "staff_access_log", "app_switch"]),
]
grouped = {t for _, ts in GROUPS for t in ts}
missing = set(tables) - grouped
assert not missing, f"tables not in a group: {missing}"

def short(t):
    t = t.replace("timestamp with time zone", "timestamptz").replace("character varying", "varchar")
    return {"character": "char", "time without time zone": "time"}.get(t, t)

# ---------- Mermaid ----------
m = ["erDiagram"]
for f in fks:
    left = "||" if f["nn"] else "|o"
    right = "o|" if f["uq"] else "o{"
    m.append(f'    {f["rt"]} {left}--{right} {f["t"]} : "{f["c"]}"')
for _, ts in GROUPS:
    for t in ts:
        m.append(f"    {t} {{")
        for c in tables[t]:
            key = "PK" if (t, c["c"]) in pkset else ("FK" if (t, c["c"]) in fkset else "")
            if c["c"] in ("created_at", "updated_at") and not key:
                continue
            ty = short(c["type"]).replace(" ", "_")
            m.append(f"        {ty} {c['c']}{(' ' + key) if key else ''}")
        m.append("    }")
mermaid = "\n".join(m)
open(os.path.join(OUT, "erd.mmd"), "w").write(mermaid + "\n")

# ---------- Graphviz ----------
COLORS = ["#E8F1FD", "#EAF7EE", "#FFF4E5", "#F3EEFD", "#E9F7F8", "#F7EDEE"]
HEAD = ["#0374DF", "#1E8E4E", "#C56A00", "#6B4BC8", "#0E8A92", "#B43A4B"]
d = ['digraph ERD {', 'graph [rankdir=LR, fontname="Helvetica", fontsize=20, labelloc=t, pad=0.4, nodesep=0.35, ranksep=1.1, splines=spline,',
     '  label=<<b>Peoples — Entity Relationship Diagram</b><br/><font point-size="12">PostgreSQL schema "peoples" · 38 tables · generated from the live database</font>>];',
     'node [shape=plain, fontname="Helvetica", fontsize=10];', 'edge [color="#7A8797", arrowsize=0.7, fontname="Helvetica", fontsize=8];']
for gi, (gname, ts) in enumerate(GROUPS):
    d.append(f'subgraph cluster_{gi} {{ label=<<b>{html.escape(gname)}</b>>; fontsize=14; style="rounded,filled"; color="#D5DCE5"; fillcolor="{COLORS[gi]}";')
    for t in ts:
        rows = [f'<tr><td colspan="2" bgcolor="{HEAD[gi]}"><font color="white"><b>{t}</b></font></td></tr>']
        for c in tables[t]:
            if c["c"] in ("created_at", "updated_at"):
                continue
            is_pk, is_fk = (t, c["c"]) in pkset, (t, c["c"]) in fkset
            name = f"<b>{c['c']}</b>" if is_pk else (f"<i>{c['c']}</i>" if is_fk else c["c"])
            tag = " 🔑" if is_pk else (" →" if is_fk else "")
            nn = "" if c["null"] == "YES" else " *"
            rows.append(f'<tr><td align="left" port="{c["c"]}">{name}{tag}</td><td align="left"><font color="#5B6573">{html.escape(short(c["type"]))}{nn}</font></td></tr>')
        d.append(f'{t} [label=<<table border="0" cellborder="1" cellspacing="0" cellpadding="3" bgcolor="white">{"".join(rows)}</table>>];')
    d.append("}")
for f in fks:
    style = "solid" if f["nn"] else "dashed"
    head = "teetee" if f["uq"] else "crowodot"
    d.append(f'{f["t"]}:{f["c"]} -> {f["rt"]}:id [dir=both, arrowtail={head}, arrowhead=teetee, style={style}];'
             if f["rt"] != "vivascore_profile" or True else "")
d.append("}")
open(os.path.join(OUT, "erd.dot"), "w").write("\n".join(d) + "\n")
print(f"tables={len(tables)} fks={len(fks)} mermaid_lines={len(m)}")

# ---------- Overview (tables + relationships only) ----------
o = ['digraph ERDOverview {', 'graph [rankdir=LR, fontname="Helvetica", fontsize=20, labelloc=t, pad=0.4, nodesep=0.25, ranksep=0.9, splines=true, newrank=true,',
     '  label=<<b>Peoples — data model overview</b><br/><font point-size="12">38 tables in 6 areas · lines show foreign keys (crow\'s foot = many)</font>>];',
     'node [shape=box, style="rounded,filled", fontname="Helvetica", fontsize=11, color="#B8C2CE", fillcolor="white", margin="0.12,0.06"];',
     'edge [color="#8C98A6", arrowsize=0.6];']
for gi, (gname, ts) in enumerate(GROUPS):
    o.append(f'subgraph cluster_{gi} {{ label=<<b>{html.escape(gname)}</b>>; fontsize=13; style="rounded,filled"; color="#D5DCE5"; fillcolor="{COLORS[gi]}";')
    for t in ts:
        o.append(f'{t} [fontcolor="{HEAD[gi]}"];')
    o.append("}")
for f in fks:
    o.append(f'{f["rt"]} -> {f["t"]} [dir=both, arrowtail={"teetee"}, arrowhead={"teetee" if f["uq"] else "crowodot"}{"" if f["nn"] else ", style=dashed"}];')
o.append("}")
open(os.path.join(OUT, "erd-overview.dot"), "w").write("\n".join(o) + "\n")

# Peoples database (PostgreSQL)

This folder holds the data model for Peoples as a standalone PostgreSQL database. The live app keeps its data in Base44. This model maps the same data one-to-one, so the backend can run on our own infrastructure when we choose. The API that reads and writes it is in [`../api`](../api).

| File | What it is |
|---|---|
| [`schema.sql`](schema.sql) | The full schema: 27 enum types, 38 tables, keys, constraints, indexes and `updated_at` triggers |
| [`erd/peoples-erd.svg`](erd/peoples-erd.svg) | Entity-relationship diagram: every table, column and link |
| [`erd/peoples-erd-overview.svg`](erd/peoples-erd-overview.svg) | One-page overview: tables and links only, grouped by area |
| [`erd/erd.mmd`](erd/erd.mmd) | The same ERD in Mermaid, which GitHub renders in the browser |
| [`tools/gen_erd.py`](tools/gen_erd.py) | Regenerates the diagrams from a live database, so they always match `schema.sql` |
| [`local/`](local) | **Run it on your own Windows computer with the app's live data:** setup script, exporter, loader and ready-made queries. Start with [`local/README.md`](local/README.md). |

## The model in six areas

| Area | Tables |
|---|---|
| **People and access** | `app_user`, `member_profile`, `address`, `staff_member`, `staff_shift`, `sign_in_attempt` |
| **Plans and payments** | `health_plan`, `health_plan_feature`, `membership`, `payment_method`, `payment_intent` |
| **Face scan and symptoms** | `face_scan`, `face_scan_result`, `face_scan_observation`, `face_scan_indicator`, `vivascore_profile`, `vivascore_observation_cache`, `symptom_session`, `symptom_message`, `symptom_possible_condition`, `symptom_red_flag` |
| **Consultations and care** | `consultation`, `referral`, `consult_message`, `prescription`, `prescription_item`, `sick_note`, `visit_rating`, `trial` |
| **Pharmacy and medicines** | `medicine_order`, `medicine_order_event`, `medication_reminder`, `medication_reminder_time`, `medication_dose_log` |
| **Privacy, audit and settings** | `consent_record`, `data_request`, `staff_access_log`, `app_switch` |

## Design decisions

- **Normalised from Base44.** Base44 stores lists inside a record, such as a prescription's medicines or a scan's results. Here each list is its own child table with a foreign key, so it can be queried, indexed and constrained.
- **Snapshots where history matters.** A membership keeps the plan name and price it was bought at. A sick note keeps the nurse's name and title. A medicine order keeps the delivery address it was sent to. Later edits can't rewrite what happened.
- **Rules in the database, not just the app.** Examples: one active membership per member, one default address per kind, one default payment method, one prescription per consultation, a shift must end after it starts, Nurse IDs must look like `PN-XXXX`, and sick-note codes must be unique.
- **UUID keys and audit columns.** Every table has a UUID primary key plus `created_at` and `updated_at`, kept current by a trigger.
- **POPIA.** Consent is an append-only record of who agreed to which wording version, and in which language. `staff_access_log` records every time a nurse opens a member's health record. Cards are stored as a label and last 4 digits only.

## Run it

```bash
createdb peoples
psql -v ON_ERROR_STOP=1 -d peoples -f schema.sql
```

Everything is created in a `peoples` schema. The script runs in one transaction, so it either fully succeeds or changes nothing.

## Regenerate the diagrams

```bash
python3 tools/gen_erd.py "-h localhost -d peoples" erd   # psql options, output folder; writes erd/*.mmd and erd/*.dot
dot -Tsvg erd/erd.dot -o erd/peoples-erd.svg
dot -Tsvg erd/erd-overview.dot -o erd/peoples-erd-overview.svg
```

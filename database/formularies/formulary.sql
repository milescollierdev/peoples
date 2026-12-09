-- =============================================================================
-- Peoples: medical-aid formularies (Base44 entities Formulary, FormularyItem)
-- Creates the two tables if needed, then loads one formulary JSON file made by
-- convert-formulary.py. Re-loading the same scheme/option/type/year replaces it.
--
--   psql -d peoples -v ON_ERROR_STOP=1 -v file=bonitas-boncore-acute-2027.json -f formulary.sql
--   (Windows: add -v WINDOWS=1)
-- =============================================================================
\set ON_ERROR_STOP 1
SET search_path = peoples, public;
SET client_min_messages = warning;

CREATE TABLE IF NOT EXISTS formulary (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name         text NOT NULL,
  scheme       text NOT NULL,
  option       text NOT NULL,
  type         text NOT NULL CHECK (type IN ('acute', 'chronic')),
  year         int  NOT NULL,
  rules_note   text,
  source_file  text,
  item_count   int  NOT NULL DEFAULT 0,
  is_active    boolean NOT NULL DEFAULT true,
  imported_at  timestamptz NOT NULL DEFAULT now(),
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (scheme, option, type, year)
);

CREATE TABLE IF NOT EXISTS formulary_item (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  formulary_id       uuid NOT NULL REFERENCES formulary(id) ON DELETE CASCADE,
  sort_order         int  NOT NULL,
  body_system        text NOT NULL,
  therapeutic_class  text NOT NULL,
  active_ingredient  text,
  nappi_code         text NOT NULL,          -- not unique: the source repeats a few
  atc_code           text,
  drug_name          text NOT NULL,
  strength           text,
  strength_as_listed text,
  dosage_form_code   text,
  dosage_form        text,
  schedule           text,
  comments           text,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS formulary_item_browse ON formulary_item (formulary_id, body_system, therapeutic_class, active_ingredient);
CREATE INDEX IF NOT EXISTS formulary_item_nappi  ON formulary_item (nappi_code);

\if :{?WINDOWS}
\set doc `type :'file'`
\else
\set doc `cat :'file'`
\endif

BEGIN;
WITH d AS (SELECT :'doc'::jsonb AS j),
f AS (
  INSERT INTO formulary (name, scheme, option, type, year, rules_note, source_file, item_count)
  SELECT j->'formulary'->>'name', j->'formulary'->>'scheme', j->'formulary'->>'option',
         j->'formulary'->>'type', (j->'formulary'->>'year')::int, j->'formulary'->>'rules_note',
         j->'formulary'->>'source_file', jsonb_array_length(j->'items')
  FROM d
  ON CONFLICT (scheme, option, type, year) DO UPDATE
    SET name = EXCLUDED.name, rules_note = EXCLUDED.rules_note, source_file = EXCLUDED.source_file,
        item_count = EXCLUDED.item_count, imported_at = now(), updated_at = now()
  RETURNING id
),
del AS (DELETE FROM formulary_item WHERE formulary_id = (SELECT id FROM f))
INSERT INTO formulary_item (formulary_id, sort_order, body_system, therapeutic_class, active_ingredient,
  nappi_code, atc_code, drug_name, strength, strength_as_listed, dosage_form_code, dosage_form, schedule, comments)
SELECT (SELECT id FROM f), (i->>'sort_order')::int, i->>'body_system', i->>'therapeutic_class', i->>'active_ingredient',
  i->>'nappi_code', i->>'atc_code', i->>'drug_name', i->>'strength', i->>'strength_as_listed',
  i->>'dosage_form_code', i->>'dosage_form', i->>'schedule', i->>'comments'
FROM d, jsonb_array_elements(j->'items') AS i;
COMMIT;

SELECT f.name, f.year, count(i.*) AS items,
       count(DISTINCT i.body_system) AS body_systems,
       count(DISTINCT i.therapeutic_class) AS sections,
       count(DISTINCT (i.therapeutic_class, i.active_ingredient)) AS subsections
FROM formulary f JOIN formulary_item i ON i.formulary_id = f.id
GROUP BY f.id ORDER BY f.year, f.name;

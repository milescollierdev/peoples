-- =============================================================================
-- Peoples: load a Base44 export into PostgreSQL
--
-- The Admin page in Peoples has "Export for PostgreSQL". It downloads
-- peoples-export.json, which looks like:
--   { "format": "peoples-postgres-export", "version": 1, "exported_at": "...",
--     "tables": { "app_user": [ {row}, ... ], "face_scan": [ ... ], ... } }
-- Each row already uses this database's column names and UUID keys.
--
-- This file creates peoples.import_export(doc) and runs it on the file
-- given as the psql variable `file`:
--   psql -d peoples -v file="C:\path\peoples-export.json" -f import.sql
-- Every load is a full refresh: the tables are emptied and reloaded in one
-- transaction, so a failed load changes nothing.
-- =============================================================================

\set ON_ERROR_STOP on
\encoding UTF8

CREATE OR REPLACE FUNCTION peoples.import_export(doc jsonb)
RETURNS TABLE (table_name text, rows_loaded integer)
LANGUAGE plpgsql AS $$
DECLARE
  -- Parents before children, so every foreign key already has its target.
  load_order text[] := ARRAY[
    'app_user', 'member_profile', 'address', 'staff_member', 'staff_shift',
    'health_plan', 'health_plan_feature', 'membership', 'payment_method', 'payment_intent',
    'face_scan', 'face_scan_result', 'face_scan_observation', 'face_scan_indicator', 'vivascore_profile',
    'symptom_session', 'symptom_message', 'symptom_possible_condition', 'symptom_red_flag',
    'consultation', 'referral', 'consult_message', 'prescription', 'prescription_item',
    'sick_note', 'visit_rating', 'trial',
    'medicine_order', 'medicine_order_event', 'medication_reminder', 'medication_reminder_time', 'medication_dose_log',
    'consent_record', 'data_request', 'staff_access_log', 'app_switch'
  ];
  t text;
  r jsonb;
  cols text;
  n integer;
BEGIN
  IF doc->>'format' IS DISTINCT FROM 'peoples-postgres-export' THEN
    RAISE EXCEPTION 'This is not a Peoples export file (expected "format": "peoples-postgres-export")';
  END IF;

  -- Full refresh: empty every table we load (children go with their parents).
  EXECUTE (SELECT 'TRUNCATE ' || string_agg(format('peoples.%I', x), ', ') || ' CASCADE' FROM unnest(load_order) x);

  FOREACH t IN ARRAY load_order LOOP
    n := 0;
    FOR r IN SELECT value FROM jsonb_array_elements(COALESCE(doc->'tables'->t, '[]'::jsonb)) LOOP
      -- Only the keys that are real columns of this table; anything else is ignored.
      SELECT string_agg(quote_ident(k), ', ') INTO cols
        FROM jsonb_object_keys(r) AS k
       WHERE EXISTS (SELECT 1 FROM information_schema.columns c
                      WHERE c.table_schema = 'peoples' AND c.table_name = t AND c.column_name = k);
      IF cols IS NULL THEN CONTINUE; END IF;
      BEGIN
        EXECUTE format('INSERT INTO peoples.%I (%s) SELECT %s FROM jsonb_populate_record(NULL::peoples.%I, $1)', t, cols, cols, t)
          USING r;
      EXCEPTION WHEN OTHERS THEN
        RAISE EXCEPTION 'Could not load a row into %: % (row id %)', t, SQLERRM, COALESCE(r->>'id', r->>'key', r->>'user_id', '?');
      END;
      n := n + 1;
    END LOOP;
    table_name := t; rows_loaded := n;
    RETURN NEXT;
  END LOOP;
END;
$$;

-- Read the file through psql (works on Windows and Mac/Linux) and load it.
\if :{?file}
  \if :{?WINDOWS}
    \set content `type :'file'`
  \else
    \set content `cat :'file'`
  \endif
  BEGIN;
  SELECT table_name AS "table", rows_loaded AS "rows" FROM peoples.import_export(:'content'::jsonb) WHERE rows_loaded > 0;
  COMMIT;
\else
  \echo 'Function created. To load a file: psql -d peoples -v file=path/to/peoples-export.json -f import.sql'
\endif

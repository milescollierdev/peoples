-- =============================================================================
-- Peoples: PostgreSQL schema (PostgreSQL 14+)
-- Source of truth: the 25 Base44 entities of the Peoples app, normalised.
--   * Nested arrays/objects in Base44 (e.g. prescription items, VivaScore
--     results, chat messages, referral) become child tables.
--   * Snapshot data that must not change after the fact (an order's delivery
--     address, the nurse's name on a sick note) is kept as columns on the row.
--   * Every table has a UUID primary key and created_at / updated_at.
-- Run:  psql -v ON_ERROR_STOP=1 -f schema.sql
-- =============================================================================

BEGIN;

CREATE SCHEMA IF NOT EXISTS peoples;
SET search_path TO peoples, public;

-- -----------------------------------------------------------------------------
-- Enumerated types
-- -----------------------------------------------------------------------------
CREATE TYPE user_role              AS ENUM ('member', 'nurse', 'admin');
CREATE TYPE app_language           AS ENUM ('zu', 'xh', 'sn', 'en', 'af');
CREATE TYPE sex_at_birth           AS ENUM ('female', 'male');
CREATE TYPE diabetes_status        AS ENUM ('no', 'type1', 'type2');
CREATE TYPE address_kind           AS ENUM ('home', 'delivery', 'other');
CREATE TYPE map_provider           AS ENUM ('google', 'osm', 'manual');
CREATE TYPE plan_tier              AS ENUM ('essential', 'advanced', 'complete');
CREATE TYPE membership_status      AS ENUM ('active', 'cancelled');
CREATE TYPE payment_method_kind    AS ENUM ('apple_pay', 'google_pay', 'card', 'paypal');
CREATE TYPE card_type              AS ENUM ('credit', 'debit');
CREATE TYPE payment_status         AS ENUM ('pending', 'paid', 'failed', 'cancelled');
CREATE TYPE verification_status    AS ENUM ('verified', 'review');
CREATE TYPE vitals_source          AS ENUM ('vivascore');
CREATE TYPE finding_severity       AS ENUM ('none', 'mild', 'moderate', 'notable');
CREATE TYPE vivascore_environment  AS ENUM ('uat', 'production');
CREATE TYPE chat_role              AS ENUM ('agent', 'member');
CREATE TYPE triage_urgency         AS ENUM ('routine', 'soon', 'urgent');
CREATE TYPE session_status         AS ENUM ('active', 'completed');
CREATE TYPE consultation_status    AS ENUM ('scheduled', 'live', 'completed', 'cancelled');
CREATE TYPE message_sender_role    AS ENUM ('member', 'nurse');
CREATE TYPE referral_type          AS ENUM ('gp', 'clinic', 'hospital', 'specialist', 'other');
CREATE TYPE referral_urgency       AS ENUM ('today', 'week', 'routine');
CREATE TYPE prescription_status    AS ENUM ('issued', 'confirmed');
CREATE TYPE dose_status            AS ENUM ('taken', 'skipped');
CREATE TYPE consent_type           AS ENUM ('health_data', 'face_scan', 'terms', 'privacy', 'marketing_sms', 'wearable_data');
CREATE TYPE data_request_type      AS ENUM ('export', 'delete');
CREATE TYPE data_request_status    AS ENUM ('open', 'in_progress', 'done', 'rejected');

-- -----------------------------------------------------------------------------
-- Shared trigger: keep updated_at current
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION touch_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END $$;

-- =============================================================================
-- 1. People and access
-- =============================================================================

-- Every person who signs in (members, nurses, admins).          [Base44: User]
CREATE TABLE app_user (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email                text NOT NULL,
  full_name            text,
  role                 user_role NOT NULL DEFAULT 'member',
  preferred_language   app_language NOT NULL DEFAULT 'en',
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT app_user_email_format CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')
);
CREATE UNIQUE INDEX app_user_email_uq ON app_user (lower(email));

-- Member-only personal and health profile (1 : 1 with app_user). [Base44: User]
CREATE TABLE member_profile (
  user_id                    uuid PRIMARY KEY REFERENCES app_user(id) ON DELETE CASCADE,
  phone                      text,
  id_number                  text,          -- South African ID number
  nsfas_number               text,
  date_of_birth              date,
  sex_at_birth               sex_at_birth,
  height_cm                  smallint CHECK (height_cm BETWEEN 120 AND 220),
  weight_kg                  smallint CHECK (weight_kg BETWEEN 30 AND 300),
  smoker                     boolean NOT NULL DEFAULT false,
  takes_bp_medication        boolean NOT NULL DEFAULT false,
  diabetes                   diabetes_status NOT NULL DEFAULT 'no',
  low_data_mode              boolean NOT NULL DEFAULT false,
  email_visit_notices        boolean NOT NULL DEFAULT true,
  created_at                 timestamptz NOT NULL DEFAULT now(),
  updated_at                 timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT member_profile_id_number_format CHECK (id_number IS NULL OR id_number ~ '^[0-9]{13}$')
);
CREATE UNIQUE INDEX member_profile_id_number_uq ON member_profile (id_number) WHERE id_number IS NOT NULL;
CREATE UNIQUE INDEX member_profile_nsfas_uq     ON member_profile (nsfas_number) WHERE nsfas_number IS NOT NULL;

-- Structured addresses with map pin.                  [Base44: User.address / delivery_address]
CREATE TABLE address (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  kind          address_kind NOT NULL DEFAULT 'home',
  formatted     text NOT NULL,
  street        text,
  unit          text,
  suburb        text,
  city          text,
  province      text,
  postal_code   text,
  country       char(2) NOT NULL DEFAULT 'ZA',
  lat           numeric(9,6) CHECK (lat BETWEEN -90 AND 90),
  lng           numeric(9,6) CHECK (lng BETWEEN -180 AND 180),
  place_id      text,
  provider      map_provider NOT NULL DEFAULT 'manual',
  directions    text,
  is_default    boolean NOT NULL DEFAULT false,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX address_user_idx ON address (user_id);
CREATE UNIQUE INDEX address_one_default_per_kind ON address (user_id, kind) WHERE is_default;

-- Nurses and other care staff (Nurse ID sign-in).               [Base44: StaffMember]
CREATE TABLE staff_member (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          uuid UNIQUE REFERENCES app_user(id) ON DELETE SET NULL,
  staff_code       text NOT NULL UNIQUE CHECK (staff_code ~ '^PN-[A-Z0-9]{4}$'),  -- Nurse ID
  full_name        text NOT NULL,
  email            text NOT NULL,
  title            text,
  active           boolean NOT NULL DEFAULT true,
  may_prescribe    boolean NOT NULL DEFAULT false,
  last_sign_in_at  timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX staff_member_email_uq ON staff_member (lower(email));

-- Nurse availability.                                              [Base44: StaffShift]
CREATE TABLE staff_shift (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id    uuid NOT NULL REFERENCES staff_member(id) ON DELETE CASCADE,
  starts_at   timestamptz NOT NULL,
  ends_at     timestamptz NOT NULL,
  note        text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT staff_shift_order CHECK (ends_at > starts_at)
);
CREATE INDEX staff_shift_staff_time_idx ON staff_shift (staff_id, starts_at);

-- Sign-in rate limiting (written by the server only).            [Base44: SignInAttempt]
CREATE TABLE sign_in_attempt (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind        text NOT NULL,          -- e.g. 'nurse_id', 'ip', 'global'
  key         text NOT NULL,          -- the Nurse ID or address being limited
  at          timestamptz NOT NULL DEFAULT now(),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sign_in_attempt_lookup_idx ON sign_in_attempt (kind, key, at DESC);

-- =============================================================================
-- 2. Plans, memberships and payments
-- =============================================================================

CREATE TABLE health_plan (                                    -- [Base44: HealthPlan]
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name                     text NOT NULL,
  tier                     plan_tier NOT NULL UNIQUE,
  tagline                  text,
  price_monthly            numeric(10,2) NOT NULL CHECK (price_monthly >= 0),
  currency                 char(3) NOT NULL DEFAULT 'ZAR',
  includes_scan            boolean NOT NULL DEFAULT true,
  includes_symptom_agent   boolean NOT NULL DEFAULT true,
  includes_video_consult   boolean NOT NULL DEFAULT false,
  includes_delivery        boolean NOT NULL DEFAULT false,
  consult_credits          smallint NOT NULL DEFAULT 0 CHECK (consult_credits >= 0),
  highlighted              boolean NOT NULL DEFAULT false,
  sort_order               smallint NOT NULL DEFAULT 0,
  created_at               timestamptz NOT NULL DEFAULT now(),
  updated_at               timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE health_plan_feature (                    -- [Base44: HealthPlan.features]
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id     uuid NOT NULL REFERENCES health_plan(id) ON DELETE CASCADE,
  position    smallint NOT NULL,
  feature     text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (plan_id, position)
);

CREATE TABLE membership (                                     -- [Base44: Membership]
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  plan_id          uuid NOT NULL REFERENCES health_plan(id) ON DELETE RESTRICT,
  plan_name        text NOT NULL,           -- snapshot at sign-up
  tier             plan_tier NOT NULL,      -- snapshot at sign-up
  price_monthly    numeric(10,2) NOT NULL CHECK (price_monthly >= 0),
  currency         char(3) NOT NULL DEFAULT 'ZAR',
  status           membership_status NOT NULL DEFAULT 'active',
  member_number    text UNIQUE,
  started_on       date NOT NULL DEFAULT current_date,
  next_billing_on  date,
  consult_credits  smallint NOT NULL DEFAULT 0 CHECK (consult_credits >= 0),
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX membership_user_idx ON membership (user_id);
CREATE UNIQUE INDEX membership_one_active_per_user ON membership (user_id) WHERE status = 'active';

CREATE TABLE payment_method (                              -- [Base44: PaymentMethod]
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  kind        payment_method_kind NOT NULL,
  label       text,
  card_type   card_type,
  brand       text,
  last4       char(4) CHECK (last4 ~ '^[0-9]{4}$'),   -- never the full card number
  holder      text,
  is_default  boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX payment_method_user_idx ON payment_method (user_id);
CREATE UNIQUE INDEX payment_method_one_default ON payment_method (user_id) WHERE is_default;

CREATE TABLE payment_intent (                               -- [Base44: PaymentIntent]
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  plan_id         uuid NOT NULL REFERENCES health_plan(id) ON DELETE RESTRICT,
  amount          numeric(10,2) NOT NULL CHECK (amount >= 0),
  currency        char(3) NOT NULL DEFAULT 'ZAR',
  status          payment_status NOT NULL DEFAULT 'pending',
  pf_payment_id   text UNIQUE,              -- PayFast reference
  token           text,                     -- PayFast subscription token
  paid_at         timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX payment_intent_user_idx ON payment_intent (user_id, created_at DESC);

-- =============================================================================
-- 3. Face scan (VivaScore) and symptom checker (Ayo)
-- =============================================================================

CREATE TABLE face_scan (                                          -- [Base44: FaceScan]
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  image_uri              text,
  verification_status    verification_status,
  identity_confidence    numeric(5,4) CHECK (identity_confidence BETWEEN 0 AND 1),
  same_person            boolean,
  photo_quality          text,
  health_score           numeric(5,1),      -- VivaScore Longevity Score
  summary                text,
  bp_systolic            smallint,
  bp_diastolic           smallint,
  pulse_rate             smallint,
  temperature_c          numeric(4,1),
  vitals_source          vitals_source,
  measured_at            timestamptz,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX face_scan_user_idx ON face_scan (user_id, created_at DESC);

CREATE TABLE face_scan_result (                -- [Base44: FaceScan.vivascore_results]
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  face_scan_id  uuid NOT NULL REFERENCES face_scan(id) ON DELETE CASCADE,
  type          text NOT NULL,     -- VivaScore observation type, e.g. Longevity_Score
  name          text NOT NULL,
  value         text NOT NULL,
  status        text,
  observed_at   timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (face_scan_id, type)
);

CREATE TABLE face_scan_observation (               -- [Base44: FaceScan.observations]
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  face_scan_id  uuid NOT NULL REFERENCES face_scan(id) ON DELETE CASCADE,
  area          text NOT NULL,
  finding       text NOT NULL,
  severity      finding_severity NOT NULL DEFAULT 'none',
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX face_scan_observation_scan_idx ON face_scan_observation (face_scan_id);

CREATE TABLE face_scan_indicator (                   -- [Base44: FaceScan.indicators]
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  face_scan_id  uuid NOT NULL REFERENCES face_scan(id) ON DELETE CASCADE,
  label         text NOT NULL,
  score         numeric(6,2),
  note          text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX face_scan_indicator_scan_idx ON face_scan_indicator (face_scan_id);

CREATE TABLE vivascore_profile (                          -- [Base44: VivaScoreProfile]
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  environment      vivascore_environment NOT NULL,
  profile_id       text NOT NULL,
  obs_generation   integer NOT NULL DEFAULT 0,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, environment),
  UNIQUE (environment, profile_id)
);

CREATE TABLE vivascore_observation_cache (       -- [Base44: VivaScoreObservationCache]
  cache_key     text PRIMARY KEY,
  profile_id    uuid NOT NULL REFERENCES vivascore_profile(id) ON DELETE CASCADE,
  language      text NOT NULL,
  generation    integer NOT NULL,
  fetched_at    timestamptz NOT NULL DEFAULT now(),
  payload       jsonb NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE symptom_session (                              -- [Base44: SymptomSession]
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id              uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  face_scan_id         uuid REFERENCES face_scan(id) ON DELETE SET NULL,
  primary_symptom      text NOT NULL,
  ai_summary           text,
  urgency              triage_urgency,
  recommended_action   text,
  ready_for_consult    boolean NOT NULL DEFAULT false,
  status               session_status NOT NULL DEFAULT 'active',
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX symptom_session_user_idx ON symptom_session (user_id, created_at DESC);

CREATE TABLE symptom_message (                     -- [Base44: SymptomSession.messages]
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id  uuid NOT NULL REFERENCES symptom_session(id) ON DELETE CASCADE,
  position    integer NOT NULL,
  role        chat_role NOT NULL,
  content     text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (session_id, position)
);

CREATE TABLE symptom_possible_condition (  -- [Base44: SymptomSession.possible_conditions]
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id  uuid NOT NULL REFERENCES symptom_session(id) ON DELETE CASCADE,
  condition   text NOT NULL,
  basis       text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX symptom_possible_condition_session_idx ON symptom_possible_condition (session_id);

CREATE TABLE symptom_red_flag (                   -- [Base44: SymptomSession.red_flags]
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id  uuid NOT NULL REFERENCES symptom_session(id) ON DELETE CASCADE,
  flag        text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX symptom_red_flag_session_idx ON symptom_red_flag (session_id);

-- =============================================================================
-- 4. Consultations and care
-- =============================================================================

CREATE TABLE consultation (                                   -- [Base44: Consultation]
  id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id               uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  nurse_id                uuid REFERENCES staff_member(id) ON DELETE SET NULL,
  symptom_session_id      uuid REFERENCES symptom_session(id) ON DELETE SET NULL,
  scheduled_at            timestamptz NOT NULL,
  duration_minutes        smallint NOT NULL DEFAULT 15 CHECK (duration_minutes BETWEEN 5 AND 120),
  status                  consultation_status NOT NULL DEFAULT 'scheduled',
  room_code               text UNIQUE,
  video_room              text,
  nurse_name              text,      -- snapshot shown to the member
  nurse_title             text,      -- snapshot shown to the member
  member_joined_at        timestamptz,
  went_live_at            timestamptz,
  reminder_sent_at        timestamptz,
  booking_notice_at       timestamptz,
  summary                 text,
  care_notes              text,
  emergency_referral      boolean NOT NULL DEFAULT false,
  emergency_referral_at   timestamptz,
  created_at              timestamptz NOT NULL DEFAULT now(),
  updated_at              timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX consultation_member_idx ON consultation (member_id, scheduled_at DESC);
CREATE INDEX consultation_queue_idx  ON consultation (status, scheduled_at);
CREATE INDEX consultation_nurse_idx  ON consultation (nurse_id, scheduled_at DESC);

CREATE TABLE referral (                                -- [Base44: Consultation.referral]
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  consultation_id  uuid NOT NULL UNIQUE REFERENCES consultation(id) ON DELETE CASCADE,
  type             referral_type NOT NULL,
  urgency          referral_urgency NOT NULL,
  reason           text NOT NULL,
  facility         text,
  referred_by_id   uuid REFERENCES staff_member(id) ON DELETE SET NULL,
  referred_at      timestamptz NOT NULL DEFAULT now(),
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE consult_message (                              -- [Base44: ConsultMessage]
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  consultation_id  uuid NOT NULL REFERENCES consultation(id) ON DELETE CASCADE,
  sender_user_id   uuid REFERENCES app_user(id) ON DELETE SET NULL,
  sender_role      message_sender_role NOT NULL,   -- set by the server, never the client
  sender_name      text,
  body             text NOT NULL CHECK (length(body) BETWEEN 1 AND 4000),
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX consult_message_consultation_idx ON consult_message (consultation_id, created_at);

CREATE TABLE prescription (                                   -- [Base44: Prescription]
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  consultation_id      uuid REFERENCES consultation(id) ON DELETE SET NULL,
  member_id            uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  issued_by_staff_id   uuid REFERENCES staff_member(id) ON DELETE SET NULL,
  issued_by_name       text,         -- snapshot
  issued_on            timestamptz NOT NULL DEFAULT now(),
  status               prescription_status NOT NULL DEFAULT 'issued',
  notes                text,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX prescription_member_idx ON prescription (member_id, issued_on DESC);
CREATE UNIQUE INDEX prescription_one_per_consultation ON prescription (consultation_id) WHERE consultation_id IS NOT NULL;

CREATE TABLE prescription_item (                        -- [Base44: Prescription.items]
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  prescription_id  uuid NOT NULL REFERENCES prescription(id) ON DELETE CASCADE,
  name             text NOT NULL,
  strength         text,
  dosage           text,
  quantity         smallint CHECK (quantity > 0),
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX prescription_item_rx_idx ON prescription_item (prescription_id);

CREATE TABLE sick_note (                                          -- [Base44: SickNote]
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  consultation_id      uuid NOT NULL REFERENCES consultation(id) ON DELETE CASCADE,
  member_id            uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  issued_by_staff_id   uuid REFERENCES staff_member(id) ON DELETE SET NULL,
  issued_by_name       text,          -- snapshot
  issued_by_title      text,          -- snapshot
  from_date            date NOT NULL,
  to_date              date NOT NULL,
  reason               text,
  fit_to_return        date,
  verification_code    text NOT NULL UNIQUE CHECK (length(verification_code) >= 10),
  issued_at            timestamptz NOT NULL DEFAULT now(),
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sick_note_dates CHECK (to_date >= from_date)
);
CREATE INDEX sick_note_member_idx ON sick_note (member_id, issued_at DESC);

CREATE TABLE visit_rating (                                    -- [Base44: VisitRating]
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  consultation_id  uuid NOT NULL UNIQUE REFERENCES consultation(id) ON DELETE CASCADE,
  member_id        uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  stars            smallint NOT NULL CHECK (stars BETWEEN 1 AND 5),
  comment          text,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);

-- Free first visit.                                                  [Base44: Trial]
CREATE TABLE trial (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id              uuid NOT NULL UNIQUE REFERENCES app_user(id) ON DELETE CASCADE,
  face_scan_id         uuid REFERENCES face_scan(id) ON DELETE SET NULL,
  symptom_session_id   uuid REFERENCES symptom_session(id) ON DELETE SET NULL,
  consultation_id      uuid REFERENCES consultation(id) ON DELETE SET NULL,
  consult_used         boolean NOT NULL DEFAULT false,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now()
);

-- =============================================================================
-- 5. Pharmacy and medicines
-- =============================================================================

CREATE TABLE medicine_order (                                -- [Base44: MedicineOrder]
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  prescription_id   uuid NOT NULL REFERENCES prescription(id) ON DELETE RESTRICT,
  member_id         uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  order_number      text NOT NULL UNIQUE,
  pharmacy_name     text,
  courier_name      text,
  tracking_number   text,
  -- Delivery address as it was when the order was placed (snapshot):
  delivery_formatted   text,
  delivery_unit        text,
  delivery_directions  text,
  delivery_lat         numeric(9,6),
  delivery_lng         numeric(9,6),
  delivery_address_id  uuid REFERENCES address(id) ON DELETE SET NULL,
  total_items       smallint CHECK (total_items >= 0),
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX medicine_order_member_idx ON medicine_order (member_id, created_at DESC);

CREATE TABLE medicine_order_event (                  -- [Base44: MedicineOrder.events]
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id    uuid NOT NULL REFERENCES medicine_order(id) ON DELETE CASCADE,
  label       text NOT NULL,
  detail      text,
  at          timestamptz NOT NULL DEFAULT now(),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX medicine_order_event_order_idx ON medicine_order_event (order_id, at);

CREATE TABLE medication_reminder (                      -- [Base44: MedicationReminder]
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  prescription_id  uuid NOT NULL REFERENCES prescription(id) ON DELETE CASCADE,
  member_id        uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  medicine_name    text NOT NULL,
  start_date       date NOT NULL,
  end_date         date,
  active           boolean NOT NULL DEFAULT true,
  notes            text,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT medication_reminder_dates CHECK (end_date IS NULL OR end_date >= start_date)
);
CREATE INDEX medication_reminder_member_idx ON medication_reminder (member_id) WHERE active;

CREATE TABLE medication_reminder_time (          -- [Base44: MedicationReminder.times]
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reminder_id  uuid NOT NULL REFERENCES medication_reminder(id) ON DELETE CASCADE,
  time_of_day  time NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (reminder_id, time_of_day)
);

CREATE TABLE medication_dose_log (                       -- [Base44: MedicationDoseLog]
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reminder_id     uuid NOT NULL REFERENCES medication_reminder(id) ON DELETE CASCADE,
  scheduled_for   timestamptz NOT NULL,
  taken_at        timestamptz,
  status          dose_status NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (reminder_id, scheduled_for)
);

-- =============================================================================
-- 6. Privacy (POPIA), audit and settings
-- =============================================================================

CREATE TABLE consent_record (                                -- [Base44: ConsentRecord]
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  consent_type  consent_type NOT NULL,
  version       text NOT NULL,
  accepted      boolean NOT NULL,
  accepted_at   timestamptz NOT NULL DEFAULT now(),
  language      app_language,          -- language the consent text was shown in
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX consent_record_user_type_idx ON consent_record (user_id, consent_type, accepted_at DESC);

CREATE TABLE data_request (                                    -- [Base44: DataRequest]
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid REFERENCES app_user(id) ON DELETE SET NULL,
  user_email      text NOT NULL,       -- kept so a deletion request survives the deletion
  type            data_request_type NOT NULL,
  status          data_request_status NOT NULL DEFAULT 'open',
  note            text,
  handled_by_id   uuid REFERENCES app_user(id) ON DELETE SET NULL,
  handled_at      timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX data_request_status_idx ON data_request (status, created_at);

CREATE TABLE staff_access_log (                            -- [Base44: StaffAccessLog]
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id         uuid REFERENCES staff_member(id) ON DELETE SET NULL,
  staff_email      text,
  action           text NOT NULL,
  consultation_id  uuid REFERENCES consultation(id) ON DELETE SET NULL,
  at               timestamptz NOT NULL DEFAULT now(),
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX staff_access_log_staff_idx ON staff_access_log (staff_id, at DESC);
CREATE INDEX staff_access_log_consultation_idx ON staff_access_log (consultation_id);

-- Launch checklist switches.                                       [Base44: AppSwitch]
CREATE TABLE app_switch (
  key            text PRIMARY KEY CHECK (key ~ '^[a-z0-9_]+$'),
  is_on          boolean NOT NULL,
  label          text,
  description    text,
  updated_by_id  uuid REFERENCES app_user(id) ON DELETE SET NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- updated_at triggers on every table
-- -----------------------------------------------------------------------------
DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT table_name FROM information_schema.columns
           WHERE table_schema = 'peoples' AND column_name = 'updated_at'
  LOOP
    EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE ON peoples.%I
                    FOR EACH ROW EXECUTE FUNCTION peoples.touch_updated_at()',
                   t.table_name || '_touch', t.table_name);
  END LOOP;
END $$;

COMMIT;

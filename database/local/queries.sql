-- =============================================================================
-- Peoples: everyday questions, answered with SQL.
-- In pgAdmin: right-click the "peoples" database > Query Tool, open this file,
-- highlight one query and press F5.
-- =============================================================================
SET search_path TO peoples;

-- 1. How many of everything?
SELECT 'members' AS what, count(*) FROM app_user WHERE role = 'member'
UNION ALL SELECT 'nurses', count(*) FROM staff_member WHERE active
UNION ALL SELECT 'face scans', count(*) FROM face_scan
UNION ALL SELECT 'symptom checks', count(*) FROM symptom_session
UNION ALL SELECT 'consultations', count(*) FROM consultation
UNION ALL SELECT 'prescriptions', count(*) FROM prescription
UNION ALL SELECT 'medicine orders', count(*) FROM medicine_order;

-- 2. Members, their plan and their latest face scan
SELECT u.full_name, u.email, u.preferred_language,
       m.plan_name, m.status AS plan_status,
       s.health_score AS latest_health_score, s.created_at::date AS scanned_on
  FROM app_user u
  LEFT JOIN membership m ON m.user_id = u.id AND m.status = 'active'
  LEFT JOIN LATERAL (SELECT * FROM face_scan f WHERE f.user_id = u.id ORDER BY f.created_at DESC LIMIT 1) s ON true
 WHERE u.role = 'member'
 ORDER BY u.full_name;

-- 3. Consultations with the member, nurse, status and any referral
SELECT c.scheduled_at, u.full_name AS member, c.nurse_name AS nurse, c.status,
       c.summary, r.type AS referral_to, r.urgency AS referral_urgency
  FROM consultation c
  JOIN app_user u ON u.id = c.member_id
  LEFT JOIN referral r ON r.consultation_id = c.id
 ORDER BY c.scheduled_at DESC;

-- 4. Prescriptions with their medicines
SELECT p.issued_on::date, u.full_name AS member, p.issued_by_name AS nurse, p.status,
       string_agg(i.name || coalesce(' ' || i.strength, '') || coalesce(' (' || i.dosage || ')', ''), '; ') AS medicines
  FROM prescription p
  JOIN app_user u ON u.id = p.member_id
  LEFT JOIN prescription_item i ON i.prescription_id = p.id
 GROUP BY p.id, u.full_name
 ORDER BY p.issued_on DESC;

-- 5. One face scan in full: vital signs plus every VivaScore result
SELECT f.created_at, f.health_score, f.pulse_rate, f.bp_systolic, f.bp_diastolic,
       r.name AS result, r.value, r.status
  FROM face_scan f
  LEFT JOIN face_scan_result r ON r.face_scan_id = f.id
 WHERE f.id = (SELECT id FROM face_scan ORDER BY created_at DESC LIMIT 1)
 ORDER BY r.name;

-- 6. Symptom checks: what members came in with and how urgent it was
SELECT s.created_at::date, u.full_name AS member, s.primary_symptom, s.urgency, s.ready_for_consult,
       (SELECT string_agg(flag, '; ') FROM symptom_red_flag f WHERE f.session_id = s.id) AS red_flags
  FROM symptom_session s
  JOIN app_user u ON u.id = s.user_id
 ORDER BY s.created_at DESC;

-- 7. Medicine deliveries and their latest tracking update
SELECT o.order_number, u.full_name AS member, o.delivery_formatted AS deliver_to,
       (SELECT label FROM medicine_order_event e WHERE e.order_id = o.id ORDER BY e.at DESC LIMIT 1) AS latest_status
  FROM medicine_order o
  JOIN app_user u ON u.id = o.member_id
 ORDER BY o.created_at DESC;

-- 8. POPIA: who opened which member records, most recent first
SELECT l.at, l.staff_email, l.action, c.scheduled_at AS consultation
  FROM staff_access_log l
  LEFT JOIN consultation c ON c.id = l.consultation_id
 ORDER BY l.at DESC
 LIMIT 50;

-- 9. POPIA: latest consent decision per member and consent type
SELECT DISTINCT ON (u.email, cr.consent_type) u.email, cr.consent_type, cr.accepted, cr.version, cr.accepted_at
  FROM consent_record cr
  JOIN app_user u ON u.id = cr.user_id
 ORDER BY u.email, cr.consent_type, cr.accepted_at DESC;

// =============================================================================
// Peoples: export the live Base44 data as peoples-export.json for PostgreSQL.
//
// How to use (admin only):
//   1. Sign in to Peoples as an admin in Chrome (peopleshealth.app or the preview).
//   2. Press F12, open the Console tab, paste this whole file and press Enter.
//   3. peoples-export.json downloads to your Downloads folder. Then run setup.ps1.
//
// Everything happens inside your own browser with your own sign-in: the data
// goes straight from Base44 to your Downloads folder and nowhere else.
// Records are reshaped into the tables in database/schema.sql. Anything that
// would break a database rule is left out and listed under "skipped".
// =============================================================================
(() => {
  "use strict";

  // ---------------------------------------------------------------- helpers
  const ENUMS = {
    role: ["member", "nurse", "admin"],
    lang: ["zu", "xh", "sn", "en", "af"],
    provider: ["google", "osm", "manual"],
    tier: ["essential", "advanced", "complete"],
    membership: ["active", "cancelled"],
    paymentKind: ["apple_pay", "google_pay", "card", "paypal"],
    cardType: ["credit", "debit"],
    paymentStatus: ["pending", "paid", "failed", "cancelled"],
    verification: ["verified", "review"],
    severity: ["none", "mild", "moderate", "notable"],
    environment: ["uat", "production"],
    urgency: ["routine", "soon", "urgent"],
    session: ["active", "completed"],
    consultation: ["scheduled", "live", "completed", "cancelled"],
    sender: ["member", "nurse"],
    referralType: ["gp", "clinic", "hospital", "specialist", "other"],
    referralUrgency: ["today", "week", "routine"],
    prescription: ["issued", "confirmed"],
    dose: ["taken", "skipped"],
    consent: ["health_data", "face_scan", "terms", "privacy", "marketing_sms", "wearable_data"],
    dataType: ["export", "delete"],
    dataStatus: ["open", "in_progress", "done", "rejected"],
  };

  const skipped = [];
  const skip = (entity, id, reason) => skipped.push({ entity, id: id ?? null, reason });

  const HEX24 = /^[0-9a-f]{24}$/i;
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  // Base44 ids are 24 hex characters; prefixing 8 zeros makes a valid, reversible UUID.
  const uuid = (id) => {
    if (typeof id !== "string" || !id) return null;
    if (UUID.test(id)) return id.toLowerCase();
    if (!HEX24.test(id)) return null;
    const h = ("00000000" + id).toLowerCase();
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  };
  const newId = () => crypto.randomUUID();
  const str = (v, max = 100000) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
  const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : null);
  const int = (v) => (num(v) === null ? null : Math.round(num(v)));
  const bool = (v) => (typeof v === "boolean" ? v : null);
  const ts = (v) => { if (!v) return null; const d = new Date(v); return Number.isNaN(d.getTime()) ? null : d.toISOString(); };
  const date = (v) => { const t = ts(v); return t ? t.slice(0, 10) : (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null); };
  const time = (v) => (typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(v.trim()) ? v.trim() : null);
  const pick = (entity, id, field, v, list) => {
    if (v === null || v === undefined || v === "") return null;
    if (list.includes(v)) return v;
    skip(entity, id, `${field} "${v}" is not one of ${list.join(", ")}; left empty`);
    return null;
  };
  const inRange = (entity, id, field, v, lo, hi) => {
    if (v === null) return null;
    if (v >= lo && v <= hi) return v;
    skip(entity, id, `${field} ${v} is outside ${lo}-${hi}; left empty`);
    return null;
  };
  const audit = (r) => ({ id: uuid(r.id), created_at: ts(r.created_date), updated_at: ts(r.updated_date) || ts(r.created_date) });
  const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined));
  const arr = (v) => (Array.isArray(v) ? v : []);

  // ---------------------------------------------------------------- transform
  function transform(E) {
    const T = {};
    const add = (table, row) => (T[table] ??= []).push(clean(row));
    const all = (name) => arr(E[name]);

    // Users first: everything else points at them.
    const userById = new Map(), userByEmail = new Map();
    for (const u of all("User")) {
      if (uuid(u.id)) userById.set(u.id, u);
      if (u.email) userByEmail.set(String(u.email).toLowerCase(), u);
    }
    const staffEmails = new Set(all("StaffMember").map((s) => String(s.email || "").toLowerCase()));
    // A reference can be a Base44 user id or an email address.
    const userRef = (v) => {
      if (!v) return null;
      if (userById.has(v)) return uuid(v);
      const u = userByEmail.get(String(v).toLowerCase());
      return u ? uuid(u.id) : null;
    };
    const owner = (r, ...fields) => {
      for (const f of fields) { const id = userRef(r[f]); if (id) return id; }
      return userRef(r.created_by_id) || userRef(r.created_by);
    };

    for (const u of all("User")) {
      const id = uuid(u.id), email = str(u.email, 320);
      if (!id || !email) { skip("User", u.id, "no id or email"); continue; }
      const role = u.role === "admin" || u._app_role === "admin" ? "admin" : staffEmails.has(email.toLowerCase()) ? "nurse" : "member";
      add("app_user", { ...audit(u), email, full_name: str(u.full_name, 200), role,
        preferred_language: ENUMS.lang.includes(u.preferred_language) ? u.preferred_language : "en" });

      const idNumber = typeof u.id_number === "string" && /^[0-9]{13}$/.test(u.id_number.trim()) ? u.id_number.trim() : null;
      if (u.id_number && !idNumber) skip("User", u.id, "id_number is not 13 digits; left empty");
      const profile = {
        user_id: id, phone: str(u.phone, 30), id_number: idNumber, nsfas_number: str(u.nsfas_number, 20),
        date_of_birth: date(u.date_of_birth), sex_at_birth: pick("User", u.id, "sex_at_birth", u.sex_at_birth, ["female", "male"]),
        height_cm: inRange("User", u.id, "height_cm", int(u.height_cm), 120, 220),
        weight_kg: inRange("User", u.id, "weight_kg", int(u.weight_kg), 30, 300),
        smoker: bool(u.smoker), takes_bp_medication: bool(u.takes_bp_medication),
        diabetes: pick("User", u.id, "diabetes", u.diabetes, ["no", "type1", "type2"]),
        low_data_mode: bool(u.low_data_mode), email_visit_notices: bool(u.email_visit_notices),
        created_at: ts(u.created_date), updated_at: ts(u.updated_date),
      };
      if (Object.entries(profile).some(([k, v]) => !["user_id", "created_at", "updated_at"].includes(k) && v !== null)) add("member_profile", profile);

      const a = u.address && typeof u.address === "object" ? u.address : null;
      const formatted = str(a?.formatted, 500) || str(u.delivery_address, 500);
      if (formatted) {
        add("address", {
          id: newId(), user_id: id, kind: "home", formatted, street: str(a?.street), unit: str(a?.unit), suburb: str(a?.suburb),
          city: str(a?.city), province: str(a?.province), postal_code: str(a?.postal_code, 10),
          country: typeof a?.country === "string" && a.country.length === 2 ? a.country.toUpperCase() : "ZA",
          lat: inRange("User", u.id, "address.lat", num(a?.lat), -90, 90), lng: inRange("User", u.id, "address.lng", num(a?.lng), -180, 180),
          place_id: str(a?.place_id), provider: ENUMS.provider.includes(a?.provider) ? a.provider : "manual",
          directions: str(a?.directions, 500), is_default: true, created_at: ts(u.updated_date), updated_at: ts(u.updated_date),
        });
      }
    }

    // Staff (nurses)
    const staffByEmail = new Map(), staffByCode = new Map(), staffByName = new Map(), staffName = new Map(), staffIds = new Set();
    for (const s of all("StaffMember")) {
      const id = uuid(s.id), code = typeof s.staff_id === "string" ? s.staff_id.trim().toUpperCase() : "";
      if (!id || !/^PN-[A-Z0-9]{4}$/.test(code) || !str(s.full_name) || !str(s.email)) { skip("StaffMember", s.id, "missing Nurse ID (PN-XXXX), name or email"); continue; }
      staffIds.add(id); staffByEmail.set(s.email.toLowerCase(), id); staffByCode.set(code, id);
      staffByName.set(str(s.full_name).toLowerCase(), id); staffName.set(id, str(s.full_name, 200));
      add("staff_member", { ...audit(s), user_id: userRef(s.email) || userRef(s.user_id), staff_code: code, full_name: str(s.full_name, 200),
        email: str(s.email, 320), title: str(s.title, 120), active: bool(s.active) ?? true, may_prescribe: bool(s.may_prescribe) ?? false,
        last_sign_in_at: ts(s.last_sign_in_at) });
    }
    const staffRef = (v) => {
      if (!v) return null;
      const id = uuid(v); if (id && staffIds.has(id)) return id;
      const s = String(v);
      return staffByEmail.get(s.toLowerCase()) || staffByCode.get(s.toUpperCase()) || staffByName.get(s.trim().toLowerCase()) || null;
    };
    for (const s of all("StaffShift")) {
      const staff = staffRef(s.staff_id) || staffRef(s.staff_email), st = ts(s.starts_at), en = ts(s.ends_at);
      if (!staff || !st || !en || en <= st) { skip("StaffShift", s.id, "no nurse, or the shift doesn't end after it starts"); continue; }
      add("staff_shift", { ...audit(s), staff_id: staff, starts_at: st, ends_at: en, note: str(s.note, 500) });
    }

    // Plans and memberships
    const planIds = new Set();
    for (const p of all("HealthPlan")) {
      const tier = pick("HealthPlan", p.id, "tier", p.tier, ENUMS.tier), price = num(p.price_monthly);
      if (!uuid(p.id) || !tier || !str(p.name) || price === null || price < 0) { skip("HealthPlan", p.id, "missing name, tier or price"); continue; }
      planIds.add(uuid(p.id));
      add("health_plan", { ...audit(p), name: str(p.name, 120), tier, tagline: str(p.tagline, 300), price_monthly: price,
        currency: typeof p.currency === "string" && p.currency.length === 3 ? p.currency.toUpperCase() : "ZAR",
        includes_scan: bool(p.includes_scan), includes_symptom_agent: bool(p.includes_symptom_agent),
        includes_video_consult: bool(p.includes_video_consult), includes_delivery: bool(p.includes_delivery),
        consult_credits: Math.max(0, int(p.consult_credits) ?? 0), highlighted: bool(p.highlighted), sort_order: int(p.sort_order) ?? 0 });
      arr(p.features).forEach((f, i) => { if (str(f)) add("health_plan_feature", { id: newId(), plan_id: uuid(p.id), position: i, feature: str(f, 300) }); });
    }
    for (const m of all("Membership")) {
      const user = owner(m, "user_id"), plan = uuid(m.plan_id), tier = pick("Membership", m.id, "tier", m.tier, ENUMS.tier), price = num(m.price_monthly);
      if (!user || !plan || !planIds.has(plan) || !tier || price === null || !str(m.plan_name)) { skip("Membership", m.id, "missing member, plan, tier or price"); continue; }
      add("membership", { ...audit(m), user_id: user, plan_id: plan, plan_name: str(m.plan_name, 120), tier, price_monthly: price,
        currency: typeof m.currency === "string" && m.currency.length === 3 ? m.currency.toUpperCase() : "ZAR",
        status: pick("Membership", m.id, "status", m.status, ENUMS.membership) ?? "active", member_number: str(m.member_number, 40),
        started_on: date(m.started_on) ?? date(m.created_date), next_billing_on: date(m.next_billing_on),
        consult_credits: Math.max(0, int(m.consult_credits) ?? 0) });
    }
    for (const p of all("PaymentMethod")) {
      const user = owner(p, "user_id"), kind = pick("PaymentMethod", p.id, "kind", p.kind, ENUMS.paymentKind);
      if (!user || !kind) { skip("PaymentMethod", p.id, "missing member or kind"); continue; }
      const last4 = typeof p.last4 === "string" && /^[0-9]{4}$/.test(p.last4) ? p.last4 : null;
      add("payment_method", { ...audit(p), user_id: user, kind, label: str(p.label, 120),
        card_type: pick("PaymentMethod", p.id, "card_type", p.card_type, ENUMS.cardType), brand: str(p.brand, 40), last4,
        holder: str(p.holder, 200), is_default: bool(p.is_default) ?? false });
    }
    for (const p of all("PaymentIntent")) {
      const user = owner(p, "user_id"), plan = uuid(p.plan_id), amount = num(p.amount);
      if (!user || !plan || !planIds.has(plan) || amount === null || amount < 0) { skip("PaymentIntent", p.id, "missing member, plan or amount"); continue; }
      // The payment token is deliberately never exported.
      add("payment_intent", { ...audit(p), user_id: user, plan_id: plan, amount,
        currency: typeof p.currency === "string" && p.currency.length === 3 ? p.currency.toUpperCase() : "ZAR",
        status: pick("PaymentIntent", p.id, "status", p.status, ENUMS.paymentStatus) ?? "pending",
        pf_payment_id: str(p.pf_payment_id, 100), paid_at: ts(p.paid_at) });
    }

    // Face scans
    const scanIds = new Set();
    for (const f of all("FaceScan")) {
      const user = owner(f, "user_id");
      if (!uuid(f.id) || !user) { skip("FaceScan", f.id, "no owner"); continue; }
      scanIds.add(uuid(f.id));
      const v = f.vitals && typeof f.vitals === "object" ? f.vitals : {};
      if (f.vitals_source && f.vitals_source !== "vivascore") skip("FaceScan", f.id, `vitals_source "${f.vitals_source}" kept as empty (not a VivaScore scan)`);
      add("face_scan", { ...audit(f), user_id: user, image_uri: str(f.image_uri, 1000),
        verification_status: pick("FaceScan", f.id, "verification_status", f.verification_status, ENUMS.verification),
        // Base44 stores this as a percentage (e.g. 85); the database uses 0-1.
        identity_confidence: inRange("FaceScan", f.id, "identity_confidence",
          num(f.identity_confidence) !== null && num(f.identity_confidence) > 1 ? num(f.identity_confidence) / 100 : num(f.identity_confidence), 0, 1),
        same_person: bool(f.same_person), photo_quality: str(f.photo_quality, 40),
        health_score: num(f.vivascore_health_score?.score) ?? num(f.health_score), summary: str(f.summary, 4000),
        bp_systolic: int(v.blood_pressure_systolic), bp_diastolic: int(v.blood_pressure_diastolic),
        pulse_rate: int(v.pulse_rate), temperature_c: num(v.temperature_c),
        vitals_source: f.vitals_source === "vivascore" ? "vivascore" : null, measured_at: ts(f.vivascore_measured_at) });
      // One row per result type (the newest one wins if VivaScore sent the same type twice).
      const byType = new Map();
      for (const r of arr(f.vivascore_results)) {
        const type = str(r?.type, 120), name = str(r?.name, 200), value = r?.value === null || r?.value === undefined ? null : String(r.value);
        if (!type || !name || value === null || value === "") continue;
        const prev = byType.get(type);
        if (!prev || (ts(r.date) || "") > (prev.observed_at || "")) byType.set(type, { id: newId(), face_scan_id: uuid(f.id), type, name, value, status: str(r.status, 40), observed_at: ts(r.date) });
      }
      for (const row of byType.values()) add("face_scan_result", row);
      for (const o of arr(f.observations)) {
        const area = typeof o === "string" ? "General" : str(o?.area, 120), finding = typeof o === "string" ? str(o) : str(o?.finding, 1000);
        if (area && finding) add("face_scan_observation", { id: newId(), face_scan_id: uuid(f.id), area, finding,
          severity: ENUMS.severity.includes(o?.severity) ? o.severity : "none" });
      }
      for (const i of arr(f.indicators)) {
        const label = typeof i === "string" ? str(i, 200) : str(i?.label, 200);
        if (label) add("face_scan_indicator", { id: newId(), face_scan_id: uuid(f.id), label, score: num(i?.score), note: str(i?.note, 1000) });
      }
    }
    for (const p of all("VivaScoreProfile")) {
      const user = owner(p, "user_id"), env = pick("VivaScoreProfile", p.id, "environment", p.environment, ENUMS.environment);
      if (!user || !env || !str(p.profile_id)) { skip("VivaScoreProfile", p.id, "missing member, environment or profile"); continue; }
      add("vivascore_profile", { ...audit(p), user_id: user, environment: env, profile_id: str(p.profile_id, 200), obs_generation: int(p.obs_generation) ?? 0 });
    }

    // Symptom checks
    const sessionIds = new Set();
    for (const s of all("SymptomSession")) {
      const user = owner(s, "user_id");
      if (!uuid(s.id) || !user) { skip("SymptomSession", s.id, "no owner"); continue; }
      const msgs = arr(s.messages);
      const firstMember = msgs.find((m) => m && (m.role === "member" || m.role === "user"));
      const primary = str(s.primary_symptom, 1000) || str(firstMember?.content, 1000) || "Not recorded";
      const scan = uuid(s.scan_id || s.face_scan_id);
      sessionIds.add(uuid(s.id));
      add("symptom_session", { ...audit(s), user_id: user, face_scan_id: scan && scanIds.has(scan) ? scan : null, primary_symptom: primary,
        ai_summary: str(s.ai_summary, 8000), urgency: pick("SymptomSession", s.id, "urgency", s.urgency, ENUMS.urgency),
        recommended_action: str(s.recommended_action, 2000), ready_for_consult: bool(s.ready_for_consult) ?? false,
        status: pick("SymptomSession", s.id, "status", s.status, ENUMS.session) ?? "active" });
      let pos = 0;
      for (const m of msgs) {
        const role = m?.role === "member" || m?.role === "user" ? "member" : m?.role === "agent" || m?.role === "assistant" ? "agent" : null;
        const content = str(m?.content, 8000);
        if (role && content) add("symptom_message", { id: newId(), session_id: uuid(s.id), position: pos++, role, content });
      }
      for (const c of arr(s.possible_conditions)) {
        const condition = typeof c === "string" ? str(c, 300) : str(c?.condition ?? c?.name, 300);
        if (condition) add("symptom_possible_condition", { id: newId(), session_id: uuid(s.id), condition, basis: typeof c === "object" ? str(c?.basis ?? c?.reason, 1000) : null });
      }
      for (const flag of arr(s.red_flags)) {
        const text = typeof flag === "string" ? str(flag, 300) : str(flag?.flag ?? flag?.text, 300);
        if (text) add("symptom_red_flag", { id: newId(), session_id: uuid(s.id), flag: text });
      }
    }

    // Consultations and care
    const consultIds = new Set(), consultMember = new Map();
    for (const c of all("Consultation")) {
      const member = owner(c, "member_id", "user_id"), at = ts(c.scheduled_at);
      if (!uuid(c.id) || !at) { skip("Consultation", c.id, "no scheduled time"); continue; }
      if (!member) { skip("Consultation", c.id, "belongs to an account that no longer exists; left out"); continue; }
      const dur = int(c.duration_minutes);
      const session = uuid(c.session_id || c.symptom_session_id);
      consultIds.add(uuid(c.id)); consultMember.set(uuid(c.id), member);
      add("consultation", { ...audit(c), member_id: member, nurse_id: staffRef(c.nurse_id) || staffRef(c.nurse_email) || staffRef(c.nurse_name),
        symptom_session_id: session && sessionIds.has(session) ? session : null, scheduled_at: at,
        duration_minutes: dur !== null && dur >= 5 && dur <= 120 ? dur : 15,
        status: pick("Consultation", c.id, "status", c.status, ENUMS.consultation) ?? "scheduled",
        room_code: str(c.room_code, 100), video_room: str(c.video_room, 500), nurse_name: str(c.nurse_name, 200), nurse_title: str(c.nurse_title, 120),
        member_joined_at: ts(c.member_joined_at), went_live_at: ts(c.went_live_at), reminder_sent_at: ts(c.reminder_sent_at),
        booking_notice_at: ts(c.booking_notice_at), summary: str(c.summary, 8000), care_notes: str(c.care_notes, 16000),
        emergency_referral: bool(c.emergency_referral) ?? false, emergency_referral_at: ts(c.emergency_referral_at) });
      const r = c.referral && typeof c.referral === "object" ? c.referral : null;
      if (r) {
        const type = pick("Consultation", c.id, "referral.type", r.type, ENUMS.referralType), urg = pick("Consultation", c.id, "referral.urgency", r.urgency, ENUMS.referralUrgency);
        if (type && urg && str(r.reason)) add("referral", { id: newId(), consultation_id: uuid(c.id), type, urgency: urg, reason: str(r.reason, 2000),
          facility: str(r.facility, 300), referred_by_id: staffRef(r.referred_by), referred_at: ts(r.referred_at) || ts(c.updated_date) });
        else skip("Consultation", c.id, "referral is missing its type, urgency or reason; left out");
      }
    }
    for (const m of all("ConsultMessage")) {
      const consult = uuid(m.consultation_id), role = pick("ConsultMessage", m.id, "sender_role", m.sender_role, ENUMS.sender), body = str(m.body ?? m.text, 4000);
      if (!consult || !consultIds.has(consult) || !role || !body) { skip("ConsultMessage", m.id, "missing visit, sender or text"); continue; }
      add("consult_message", { ...audit(m), consultation_id: consult, sender_user_id: userRef(m.sender_user_id) || userRef(m.created_by_id),
        sender_role: role, sender_name: str(m.sender_name, 200), body });
    }
    const prescriptionIds = new Set(), prescriptionMember = new Map(), usedConsults = new Set();
    for (const p of all("Prescription")) {
      let consult = uuid(p.consultation_id);
      if (consult && !consultIds.has(consult)) consult = null;
      const member = owner(p, "member_id", "user_id") || (consult ? consultMember.get(consult) : null);
      if (!uuid(p.id) || !member) { skip("Prescription", p.id, "no member"); continue; }
      if (consult && usedConsults.has(consult)) { skip("Prescription", p.id, "a second prescription for the same visit; linked to no visit"); consult = null; }
      if (consult) usedConsults.add(consult);
      prescriptionIds.add(uuid(p.id)); prescriptionMember.set(uuid(p.id), member);
      const staff = staffRef(p.issued_by_staff_id) || staffRef(p.issued_by);
      const issuer = typeof p.issued_by === "string" && !p.issued_by.includes("@") && !HEX24.test(p.issued_by) ? p.issued_by : null;
      add("prescription", { ...audit(p), consultation_id: consult, member_id: member, issued_by_staff_id: staff,
        issued_by_name: str(p.issued_by_name, 200) || str(issuer, 200) || (staff ? staffName.get(staff) : null), issued_on: ts(p.issued_on) || ts(p.created_date),
        status: pick("Prescription", p.id, "status", p.status, ENUMS.prescription) ?? "issued", notes: str(p.notes, 4000) });
      for (const i of arr(p.items)) {
        const name = str(i?.name, 300); if (!name) continue;
        const qty = int(i?.quantity);
        if (qty !== null && qty <= 0) skip("Prescription", p.id, `item "${name}" quantity ${qty} left empty`);
        add("prescription_item", { id: newId(), prescription_id: uuid(p.id), name, strength: str(i?.strength, 100), dosage: str(i?.dosage, 500),
          quantity: qty !== null && qty > 0 ? qty : null });
      }
    }
    for (const n of all("SickNote")) {
      const consult = uuid(n.consultation_id), from = date(n.from_date), to = date(n.to_date), code = str(n.verification_code, 100);
      if (!consult || !consultIds.has(consult) || !from || !to || to < from || !code || code.length < 10) { skip("SickNote", n.id, "missing visit, dates or verification code"); continue; }
      add("sick_note", { ...audit(n), consultation_id: consult, member_id: owner(n, "member_id", "user_id") || consultMember.get(consult),
        issued_by_staff_id: staffRef(n.issued_by_staff_id) || staffRef(n.issued_by), issued_by_name: str(n.issued_by_name, 200),
        issued_by_title: str(n.issued_by_title, 120), from_date: from, to_date: to, reason: str(n.reason, 2000), fit_to_return: date(n.fit_to_return),
        verification_code: code, issued_at: ts(n.issued_at) || ts(n.created_date) });
    }
    const rated = new Set();
    for (const v of all("VisitRating")) {
      const consult = uuid(v.consultation_id), stars = int(v.stars);
      if (!consult || !consultIds.has(consult) || stars === null || stars < 1 || stars > 5 || rated.has(consult)) { skip("VisitRating", v.id, "missing visit, stars not 1-5, or a second rating"); continue; }
      rated.add(consult);
      add("visit_rating", { ...audit(v), consultation_id: consult, member_id: owner(v, "member_id", "user_id") || consultMember.get(consult), stars, comment: str(v.comment, 2000) });
    }
    const trialUsers = new Set();
    for (const t of all("Trial")) {
      const user = owner(t, "user_id");
      if (!user || trialUsers.has(user)) { skip("Trial", t.id, "no member, or a second trial"); continue; }
      trialUsers.add(user);
      const scan = uuid(t.scan_id || t.face_scan_id), consult = uuid(t.consultation_id), session = uuid(t.symptom_session_id || t.session_id);
      add("trial", { ...audit(t), user_id: user, face_scan_id: scan && scanIds.has(scan) ? scan : null,
        symptom_session_id: session && sessionIds.has(session) ? session : null,
        consultation_id: consult && consultIds.has(consult) ? consult : null, consult_used: bool(t.consult_used) ?? false });
    }

    // Pharmacy and medicines
    for (const o of all("MedicineOrder")) {
      const presc = uuid(o.prescription_id), number = str(o.order_number, 60);
      if (!presc || !prescriptionIds.has(presc) || !number) { skip("MedicineOrder", o.id, "missing prescription or order number"); continue; }
      const total = int(o.total_items);
      add("medicine_order", { ...audit(o), prescription_id: presc, member_id: owner(o, "member_id", "user_id") || prescriptionMember.get(presc),
        order_number: number, pharmacy_name: str(o.pharmacy_name, 200), courier_name: str(o.courier_name, 200), tracking_number: str(o.tracking_number, 100),
        delivery_formatted: str(o.delivery_formatted, 500) || str(typeof o.delivery_address === "string" ? o.delivery_address : o.delivery_address?.formatted, 500),
        delivery_unit: str(o.delivery_unit ?? o.delivery_address?.unit, 100), delivery_directions: str(o.delivery_directions ?? o.delivery_address?.directions, 500),
        delivery_lat: num(o.delivery_lat ?? o.delivery_address?.lat), delivery_lng: num(o.delivery_lng ?? o.delivery_address?.lng),
        total_items: total !== null && total >= 0 ? total : null });
      for (const e of arr(o.events)) {
        const label = str(e?.label, 200);
        if (label) add("medicine_order_event", { id: newId(), order_id: uuid(o.id), label, detail: str(e?.detail, 1000), at: ts(e?.at) || ts(o.created_date) });
      }
    }
    const reminderIds = new Set();
    for (const r of all("MedicationReminder")) {
      const presc = uuid(r.prescription_id), start = date(r.start_date), end = date(r.end_date);
      if (!presc || !prescriptionIds.has(presc) || !str(r.medicine_name) || !start) { skip("MedicationReminder", r.id, "missing prescription, medicine or start date"); continue; }
      reminderIds.add(uuid(r.id));
      add("medication_reminder", { ...audit(r), prescription_id: presc, member_id: owner(r, "member_id", "user_id") || prescriptionMember.get(presc),
        medicine_name: str(r.medicine_name, 300), start_date: start, end_date: end && end >= start ? end : null,
        active: bool(r.active) ?? true, notes: str(r.notes, 2000) });
      const seen = new Set();
      for (const t of arr(r.times)) { const tod = time(t); if (tod && !seen.has(tod.slice(0, 5))) { seen.add(tod.slice(0, 5)); add("medication_reminder_time", { id: newId(), reminder_id: uuid(r.id), time_of_day: tod }); } }
    }
    const doses = new Set();
    for (const d of all("MedicationDoseLog")) {
      const rem = uuid(d.reminder_id), at = ts(d.scheduled_for), status = pick("MedicationDoseLog", d.id, "status", d.status, ENUMS.dose);
      if (!rem || !reminderIds.has(rem) || !at || !status || doses.has(rem + at)) { skip("MedicationDoseLog", d.id, "missing reminder, time or status"); continue; }
      doses.add(rem + at);
      add("medication_dose_log", { ...audit(d), reminder_id: rem, scheduled_for: at, taken_at: ts(d.taken_at), status });
    }

    // Privacy, audit and settings
    for (const c of all("ConsentRecord")) {
      const user = owner(c, "user_id"), type = pick("ConsentRecord", c.id, "consent_type", c.consent_type, ENUMS.consent);
      if (!user || !type || !str(c.version) || bool(c.accepted) === null) { skip("ConsentRecord", c.id, "missing member, type, version or decision"); continue; }
      add("consent_record", { ...audit(c), user_id: user, consent_type: type, version: str(c.version, 60), accepted: c.accepted,
        accepted_at: ts(c.accepted_at) || ts(c.created_date), language: ENUMS.lang.includes(c.language) ? c.language : null });
    }
    for (const r of all("DataRequest")) {
      const type = pick("DataRequest", r.id, "type", r.type, ENUMS.dataType), email = str(r.user_email, 320);
      if (!type || !email) { skip("DataRequest", r.id, "missing type or email"); continue; }
      add("data_request", { ...audit(r), user_id: userRef(r.user_id) || userRef(email), user_email: email, type,
        status: pick("DataRequest", r.id, "status", r.status, ENUMS.dataStatus) ?? "open", note: str(r.note, 2000),
        handled_by_id: userRef(r.handled_by), handled_at: ts(r.handled_at) });
    }
    for (const l of all("StaffAccessLog")) {
      if (!str(l.action)) { skip("StaffAccessLog", l.id, "no action"); continue; }
      const consult = uuid(l.consultation_id);
      add("staff_access_log", { ...audit(l), staff_id: staffRef(l.staff_id) || staffRef(l.staff_email), staff_email: str(l.staff_email, 320),
        action: str(l.action, 200), consultation_id: consult && consultIds.has(consult) ? consult : null, at: ts(l.at) || ts(l.created_date) });
    }
    for (const s of all("AppSwitch")) {
      const key = typeof s.key === "string" ? s.key.trim() : "";
      if (!/^[a-z0-9_]+$/.test(key) || bool(s.on ?? s.is_on) === null) { skip("AppSwitch", s.id, "key isn't lowercase letters, digits and underscores, or no on/off value"); continue; }
      add("app_switch", { key, is_on: bool(s.on ?? s.is_on), label: str(s.label, 200), description: str(s.description, 1000),
        updated_by_id: userRef(s.updated_by), created_at: ts(s.created_date), updated_at: ts(s.updated_at) || ts(s.updated_date) });
    }

    // Values the database requires to be unique: keep the first, report the rest.
    const UNIQUE = {
      app_user: [(r) => r.email?.toLowerCase()], staff_member: [(r) => r.staff_code, (r) => r.email?.toLowerCase(), (r) => r.user_id],
      member_profile: [(r) => r.id_number, (r) => r.nsfas_number], health_plan: [(r) => r.tier],
      membership: [(r) => r.member_number, (r) => (r.status === "active" ? r.user_id : null)],
      payment_intent: [(r) => r.pf_payment_id], consultation: [(r) => r.room_code],
      medicine_order: [(r) => r.order_number], sick_note: [(r) => r.verification_code],
      vivascore_profile: [(r) => r.user_id + "|" + r.environment, (r) => r.environment + "|" + r.profile_id],
    };
    for (const [table, keys] of Object.entries(UNIQUE)) {
      if (!T[table]) continue;
      keys.forEach((key, k) => {
        const seen = new Set();
        T[table] = T[table].filter((row) => {
          const v = key(row);
          if (v === null || v === undefined) return true;
          if (!seen.has(v)) { seen.add(v); return true; }
          skip(table, row.id ?? null, `duplicate value for a field that must be unique (check ${k + 1}); left out`);
          return false;
        });
      });
    }
    return T;
  }

  // ---------------------------------------------------------------- fetch + download (browser only)
  const ENTITIES = ["User", "StaffMember", "StaffShift", "HealthPlan", "Membership", "PaymentMethod", "PaymentIntent",
    "FaceScan", "VivaScoreProfile", "SymptomSession", "Consultation", "ConsultMessage", "Prescription", "SickNote",
    "VisitRating", "Trial", "MedicineOrder", "MedicationReminder", "MedicationDoseLog", "ConsentRecord", "DataRequest",
    "StaffAccessLog", "AppSwitch"];
  const APP_ID = "6ae70fda6befdc82a7df5ac6";

  async function fetchEntity(name, token) {
    const rows = [];
    for (let skipN = 0; ; skipN += 500) {
      let res;
      for (let attempt = 0; attempt < 5; attempt++) {
        res = await fetch(`/api/apps/${APP_ID}/entities/${name}?limit=500&skip=${skipN}`, { headers: { Authorization: "Bearer " + token } });
        if (res.status !== 429) break;
        await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
      }
      if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
      const page = await res.json();
      const list = Array.isArray(page) ? page : arr(page?.items);
      // Stop if the server ignored "skip" and sent the same page again.
      if (list.length && rows.some((r) => r.id === list[0].id)) return rows;
      rows.push(...list);
      if (list.length < 500) return rows;
    }
  }

  async function run() {
    const token = localStorage.getItem("base44_access_token");
    if (!token) throw new Error("Sign in to Peoples first.");
    const E = {};
    for (const name of ENTITIES) {
      E[name] = await fetchEntity(name, token);
      await new Promise((r) => setTimeout(r, 400));
    }
    const tables = transform(E);
    const doc = { format: "peoples-postgres-export", version: 1, exported_at: new Date().toISOString(), source_app: APP_ID, tables, skipped };
    const counts = Object.fromEntries(Object.entries(tables).map(([k, v]) => [k, v.length]));
    // Dry run (window.__peoplesDryRun = true): check the data without downloading anything.
    if (window.__peoplesDryRun) return { dryRun: true, tables: counts, skipped: skipped.map((s) => `${s.entity}: ${s.reason}`) };
    const blob = new Blob([JSON.stringify(doc)], { type: "application/json" });
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: "peoples-export.json" });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    console.log("Peoples export downloaded:", counts, `${skipped.length} note(s):`, skipped);
    return { tables: counts, skipped: skipped.map((s) => `${s.entity}: ${s.reason}`) };
  }

  if (typeof window !== "undefined" && typeof document !== "undefined") {
    window.__peoplesExport = run();
  } else {
    globalThis.PeoplesExport = { transform, uuid, skipped };
  }
})();

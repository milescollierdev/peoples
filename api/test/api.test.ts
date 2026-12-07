// Integration tests: run every endpoint against a real PostgreSQL database built from
// database/schema.sql. They WIPE the "peoples" schema, so point TEST_DATABASE_URL at a
// throwaway database:
//   TEST_DATABASE_URL=postgres://postgres@localhost/peoples_test npm test
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { FastifyInstance } from "fastify";
import type pg from "pg";
import { buildApp } from "../src/app.js";
import { signToken, type Role } from "../src/auth.js";
import { createPool } from "../src/db.js";

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error("Set TEST_DATABASE_URL to a throwaway database (the tests wipe it)");
process.env.JWT_SECRET ??= "test-secret-that-is-at-least-32-characters-long";

let pool: pg.Pool;
let app: FastifyInstance;
const ids: Record<string, string> = {};
const tokens: Record<string, string> = {};

async function call(who: string | null, method: string, path: string, body?: unknown) {
  const res = await app.inject({
    method: method as any, url: path, payload: body as any,
    headers: who ? { authorization: `Bearer ${tokens[who]}` } : {},
  });
  return { status: res.statusCode, body: res.body ? res.json() : undefined };
}

before(async () => {
  pool = createPool(url);
  await pool.query("DROP SCHEMA IF EXISTS peoples CASCADE");
  await pool.query(readFileSync(new URL("../../database/schema.sql", import.meta.url), "utf8"));
  const user = async (key: string, email: string, role: Role, name: string) => {
    ids[key] = (await pool.query("INSERT INTO peoples.app_user (email, role, full_name) VALUES ($1, $2, $3) RETURNING id", [email, role, name])).rows[0].id;
    tokens[key] = await signToken(ids[key], role);
  };
  await user("admin", "admin@peoples.test", "admin", "Admin");
  await user("thandi", "thandi@peoples.test", "member", "Thandi Nkosi");
  await user("pieter", "pieter@peoples.test", "member", "Pieter van Wyk");
  await user("nurse", "nurse@peoples.test", "nurse", "Sister Dlamini");
  await user("nurse2", "nurse2@peoples.test", "nurse", "Nurse Moyo");
  const staff = async (key: string, code: string, mayPrescribe: boolean) =>
    (ids[key + "Staff"] = (await pool.query(
      "INSERT INTO peoples.staff_member (user_id, staff_code, full_name, email, title, may_prescribe) SELECT id, $2, full_name, email, 'Professional Nurse', $3 FROM peoples.app_user WHERE id = $1 RETURNING id",
      [ids[key], code, mayPrescribe])).rows[0].id);
  await staff("nurse", "PN-7K3Q", true);
  await staff("nurse2", "PN-9XWM", false);
  app = buildApp(pool);
});

after(async () => { await app.close(); await pool.end(); });

describe("access rules", () => {
  test("signing in is required, and roles are enforced", async () => {
    assert.equal((await call(null, "GET", "/api/v1/addresses")).status, 401);
    assert.equal((await call("thandi", "GET", "/api/v1/users")).status, 403);
    assert.equal((await call("admin", "GET", "/api/v1/users")).body.total, 5);
  });

  test("a bad token is rejected", async () => {
    const res = await app.inject({ url: "/api/v1/me", headers: { authorization: "Bearer nonsense" } });
    assert.equal(res.statusCode, 401);
  });

  test("invalid input returns field-level messages", async () => {
    const r = await call("admin", "POST", "/api/v1/users", { email: "not-an-email" });
    assert.equal(r.status, 400);
    assert.equal(r.body.error.code, "validation_failed");
    assert.equal(r.body.error.details[0].path, "email");
    assert.equal((await call("admin", "GET", "/api/v1/users/not-a-uuid")).status, 400);
  });
});

describe("plans (public catalogue)", () => {
  test("admin creates a plan; anyone can read it with features in order", async () => {
    const r = await call("admin", "POST", "/api/v1/plans", {
      name: "Advanced", tier: "advanced", priceMonthly: 149, includesVideoConsult: true, consultCredits: 2,
      features: ["Face scan", "Ayo symptom checker", "2 nurse video visits"],
    });
    assert.equal(r.status, 201);
    ids.plan = r.body.id;
    const pub = await call(null, "GET", "/api/v1/plans");
    assert.deepEqual(pub.body.data[0].features, ["Face scan", "Ayo symptom checker", "2 nurse video visits"]);
    assert.equal(pub.body.data[0].priceMonthly, 149);
    assert.equal((await call("thandi", "POST", "/api/v1/plans", { name: "x", tier: "essential", priceMonthly: 1 })).status, 403);
  });

  test("a duplicate tier is a 409 conflict", async () => {
    const r = await call("admin", "POST", "/api/v1/plans", { name: "Again", tier: "advanced", priceMonthly: 10 });
    assert.equal(r.status, 409);
  });
});

describe("me and profile", () => {
  test("a member saves their profile and language, and reads it back via /me", async () => {
    const p = await call("thandi", "PUT", "/api/v1/me/profile", { phone: "+27 82 000 0000", heightCm: 165, diabetes: "no" });
    assert.equal(p.status, 200);
    assert.equal(p.body.heightCm, 165);
    await call("thandi", "PUT", "/api/v1/me/profile", { weightKg: 70 }); // upsert keeps earlier fields
    await call("thandi", "PATCH", "/api/v1/me", { preferredLanguage: "zu" });
    const me = await call("thandi", "GET", "/api/v1/me");
    assert.equal(me.body.user.preferredLanguage, "zu");
    assert.equal(me.body.profile.heightCm, 165);
    assert.equal(me.body.profile.weightKg, 70);
  });

  test("changing one field never resets the others", async () => {
    await call("thandi", "PATCH", "/api/v1/me", { fullName: "Thandi Nkosi" });
    assert.equal((await call("thandi", "GET", "/api/v1/me")).body.user.preferredLanguage, "zu");
  });

  test("unknown profile fields are rejected", async () => {
    assert.equal((await call("thandi", "PUT", "/api/v1/me/profile", { role: "admin" })).status, 400);
  });
});

describe("addresses", () => {
  test("only one default address per kind", async () => {
    const a = await call("thandi", "POST", "/api/v1/addresses", {
      formatted: "12 Long St, Cape Town City Centre, Cape Town, 8000", city: "Cape Town", postalCode: "8000",
      lat: -33.9209, lng: 18.4187, provider: "google", isDefault: true, directions: "Blue gate",
    });
    assert.equal(a.status, 201);
    assert.equal(a.body.lat, -33.9209);
    ids.address = a.body.id;
    const b = await call("thandi", "POST", "/api/v1/addresses", { formatted: "5 Main Rd, Soweto, 1804", isDefault: true });
    const list = await call("thandi", "GET", "/api/v1/addresses");
    assert.deepEqual(list.body.data.filter((x: any) => x.isDefault).map((x: any) => x.id), [b.body.id]);
    await call("thandi", "PATCH", `/api/v1/addresses/${ids.address}`, { isDefault: true });
    const again = await call("thandi", "GET", "/api/v1/addresses");
    assert.deepEqual(again.body.data.filter((x: any) => x.isDefault).map((x: any) => x.id), [ids.address]);
  });

  test("members can't see or change each other's addresses", async () => {
    assert.equal((await call("pieter", "GET", `/api/v1/addresses/${ids.address}`)).status, 404);
    assert.equal((await call("pieter", "PATCH", `/api/v1/addresses/${ids.address}`, { unit: "x" })).status, 404);
    assert.equal((await call("pieter", "GET", "/api/v1/addresses")).body.total, 0);
  });
});

describe("memberships and payment methods", () => {
  test("joining copies the plan's name and price and issues a member number", async () => {
    const m = await call("thandi", "POST", "/api/v1/memberships", { planId: ids.plan });
    assert.equal(m.status, 201);
    assert.equal(m.body.planName, "Advanced");
    assert.equal(m.body.consultCredits, 2);
    assert.match(m.body.memberNumber, /^PM-[A-Z0-9]{8}$/);
    assert.equal(m.body.userId, ids.thandi);
    ids.membership = m.body.id;
    assert.equal((await call("thandi", "POST", "/api/v1/memberships", { planId: ids.plan })).status, 409);
  });

  test("members may cancel, but not change credits", async () => {
    assert.equal((await call("thandi", "PATCH", `/api/v1/memberships/${ids.membership}`, { consultCredits: 99 })).status, 403);
    const c = await call("thandi", "PATCH", `/api/v1/memberships/${ids.membership}`, { status: "cancelled" });
    assert.equal(c.body.status, "cancelled");
  });

  test("card details keep only the last 4 digits", async () => {
    const r = await call("thandi", "POST", "/api/v1/payment-methods", { kind: "card", cardType: "debit", brand: "Visa", last4: "4242", isDefault: true });
    assert.equal(r.status, 201);
    assert.equal(r.body.last4, "4242");
    const { rows } = await pool.query("SELECT last4 FROM peoples.payment_method WHERE id = $1", [r.body.id]);
    assert.equal(rows[0].last4, "4242");
  });
});

describe("face scans and symptom checks", () => {
  test("a scan is saved with its results, and nurse views are logged", async () => {
    const r = await call("thandi", "POST", "/api/v1/face-scans", {
      healthScore: 742, bpSystolic: 118, bpDiastolic: 76, pulseRate: 72, vitalsSource: "vivascore",
      results: [{ type: "Longevity_Score", name: "Longevity", value: 742 }, { type: "BloodPressureRisk", name: "BP risk", value: "low" }],
      observations: [{ area: "Skin", finding: "Normal tone", severity: "none" }],
    });
    assert.equal(r.status, 201);
    assert.equal(r.body.results.length, 2);
    assert.equal(r.body.results[0].value, "742");
    ids.scan = r.body.id;
    const seen = await call("nurse", "GET", `/api/v1/face-scans/${ids.scan}`);
    assert.equal(seen.status, 200);
    const log = await call("admin", "GET", `/api/v1/staff-access-log?staffId=${ids.nurseStaff}`);
    assert.equal(log.body.data[0].action, "view_face_scan");
  });

  test("a symptom chat keeps its messages in order and updates replace them", async () => {
    const s = await call("thandi", "POST", "/api/v1/symptom-sessions", {
      primarySymptom: "Headache for 3 days", faceScanId: ids.scan,
      messages: [{ role: "agent", content: "Sawubona! What brings you in?" }, { role: "member", content: "My head hurts" }],
      redFlags: ["Worst headache of my life"],
    });
    assert.equal(s.status, 201);
    ids.session = s.body.id;
    const u = await call("thandi", "PATCH", `/api/v1/symptom-sessions/${ids.session}`, {
      urgency: "soon", readyForConsult: true,
      messages: [...s.body.messages, { role: "agent", content: "Let's book a nurse." }],
    });
    assert.deepEqual(u.body.messages.map((m: any) => m.role), ["agent", "member", "agent"]);
    assert.deepEqual(u.body.redFlags, ["Worst headache of my life"]);
  });

  test("you can't attach someone else's scan", async () => {
    const r = await call("pieter", "POST", "/api/v1/symptom-sessions", { primarySymptom: "Cough", faceScanId: ids.scan });
    assert.equal(r.status, 422);
  });
});

describe("a nurse visit from booking to sick note", () => {
  test("a member books a visit and gets a room code", async () => {
    const c = await call("thandi", "POST", "/api/v1/consultations", { symptomSessionId: ids.session, scheduledAt: "2027-02-01T09:00:00+02:00" });
    assert.equal(c.status, 201);
    assert.equal(c.body.status, "scheduled");
    assert.match(c.body.roomCode, /^PPL-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    ids.consult = c.body.id;
  });

  test("members can't write clinical notes", async () => {
    const r = await call("thandi", "PATCH", `/api/v1/consultations/${ids.consult}`, { summary: "I'm fine" });
    assert.equal(r.status, 403);
  });

  test("the nurse goes live and is recorded on the visit", async () => {
    const r = await call("nurse", "PATCH", `/api/v1/consultations/${ids.consult}`, { status: "live" });
    assert.equal(r.body.nurseId, ids.nurseStaff);
    assert.equal(r.body.nurseName, "Sister Dlamini");
    assert.ok(r.body.wentLiveAt);
  });

  test("chat messages get their sender from the server", async () => {
    await call("thandi", "POST", `/api/v1/consultations/${ids.consult}/messages`, { body: "Hello Sister" });
    await call("nurse", "POST", `/api/v1/consultations/${ids.consult}/messages`, { body: "Hello Thandi, how are you feeling?" });
    const m = await call("thandi", "GET", `/api/v1/consultations/${ids.consult}/messages`);
    assert.deepEqual(m.body.data.map((x: any) => [x.senderRole, x.senderName]), [["member", "Thandi Nkosi"], ["nurse", "Sister Dlamini"]]);
    assert.equal((await call("pieter", "GET", `/api/v1/consultations/${ids.consult}/messages`)).status, 404);
  });

  test("a nurse who may not prescribe can't issue a prescription", async () => {
    const r = await call("nurse2", "POST", `/api/v1/consultations/${ids.consult}/finalize`, {
      summary: "Tension headache", prescription: { items: [{ name: "Paracetamol", strength: "500 mg" }] },
    });
    assert.equal(r.status, 403);
  });

  test("finishing a visit saves everything in one step", async () => {
    const r = await call("nurse", "POST", `/api/v1/consultations/${ids.consult}/finalize`, {
      summary: "Tension headache", careNotes: "Hydrate, rest, screen time down.",
      prescription: { items: [{ name: "Paracetamol", strength: "500 mg", dosage: "2 tablets every 6 hours", quantity: 20 }] },
      sickNote: { fromDate: "2027-02-01", toDate: "2027-02-02", reason: "Unwell" },
      referral: { type: "clinic", urgency: "week", reason: "Eye test" },
    });
    assert.equal(r.status, 200);
    assert.equal(r.body.consultation.status, "completed");
    assert.equal(r.body.consultation.referral.type, "clinic");
    assert.equal(r.body.prescription.items[0].name, "Paracetamol");
    assert.equal(r.body.prescription.issuedByName, "Sister Dlamini");
    assert.match(r.body.sickNote.verificationCode, /^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    ids.prescription = r.body.prescription.id;
    ids.code = r.body.sickNote.verificationCode;
    assert.equal((await call("nurse", "POST", `/api/v1/consultations/${ids.consult}/finalize`, { summary: "again" })).status, 409);
  });

  test("an employer can verify the sick note without seeing health details", async () => {
    const v = await call(null, "GET", `/api/v1/sick-notes/verify/${ids.code.toLowerCase()}`);
    assert.equal(v.body.valid, true);
    assert.equal(v.body.fromDate, "2027-02-01");
    assert.equal(v.body.reason, undefined);
    assert.equal((await call(null, "GET", "/api/v1/sick-notes/verify/NOPE-NOPE-NOPE")).body.valid, false);
  });

  test("the member confirms the prescription and rates the visit", async () => {
    assert.equal((await call("thandi", "PATCH", `/api/v1/prescriptions/${ids.prescription}`, { notes: "x" })).status, 403);
    const p = await call("thandi", "PATCH", `/api/v1/prescriptions/${ids.prescription}`, { status: "confirmed" });
    assert.equal(p.body.status, "confirmed");
    const r = await call("thandi", "POST", "/api/v1/visit-ratings", { consultationId: ids.consult, stars: 5, comment: "Ngiyabonga!" });
    assert.equal(r.status, 201);
    assert.equal((await call("pieter", "POST", "/api/v1/visit-ratings", { consultationId: ids.consult, stars: 1 })).status, 422);
  });
});

describe("medicine delivery and reminders", () => {
  test("an order copies the delivery address and tracks events", async () => {
    const o = await call("nurse", "POST", "/api/v1/medicine-orders", { prescriptionId: ids.prescription, deliveryAddressId: ids.address, pharmacyName: "Peoples Pharmacy" });
    assert.equal(o.status, 201);
    assert.equal(o.body.memberId, ids.thandi);
    assert.equal(o.body.deliveryDirections, "Blue gate");
    assert.equal(o.body.totalItems, 1);
    assert.match(o.body.orderNumber, /^ORD-\d{8}-[A-Z0-9]{5}$/);
    await call("nurse", "POST", `/api/v1/medicine-orders/${o.body.id}/events`, { label: "Out for delivery" });
    const mine = await call("thandi", "GET", `/api/v1/medicine-orders/${o.body.id}`);
    assert.equal(mine.body.events[0].label, "Out for delivery");
    assert.equal((await call("thandi", "POST", "/api/v1/medicine-orders", { prescriptionId: ids.prescription })).status, 403);
  });

  test("reminders and dose logs belong to the member", async () => {
    const r = await call("thandi", "POST", "/api/v1/medication-reminders", {
      prescriptionId: ids.prescription, medicineName: "Paracetamol", startDate: "2027-02-01", times: ["08:00", "20:00"],
    });
    assert.equal(r.status, 201);
    assert.deepEqual(r.body.times, ["08:00:00", "20:00:00"]);
    const d = await call("thandi", "POST", "/api/v1/dose-logs", { reminderId: r.body.id, scheduledFor: "2027-02-01T08:00:00+02:00", status: "taken" });
    assert.equal(d.status, 201);
    assert.ok(d.body.takenAt);
    assert.equal((await call("pieter", "GET", `/api/v1/dose-logs/${d.body.id}`)).status, 404);
    assert.equal((await call("pieter", "POST", "/api/v1/dose-logs", { reminderId: r.body.id, scheduledFor: "2027-02-01T20:00:00+02:00", status: "taken" })).status, 422);
    assert.equal((await call("pieter", "POST", "/api/v1/medication-reminders", { prescriptionId: ids.prescription, medicineName: "x", startDate: "2027-02-01", times: ["08:00"] })).status, 422);
  });
});

describe("privacy and settings", () => {
  test("consent is append-only", async () => {
    const c = await call("thandi", "POST", "/api/v1/consents", { consentType: "face_scan", version: "2026-12", accepted: true, language: "zu" });
    assert.equal(c.status, 201);
    assert.ok(c.body.acceptedAt);
    assert.equal((await call("thandi", "PATCH", `/api/v1/consents/${c.body.id}`, { accepted: false })).status, 404);
  });

  test("data requests are recorded and an admin closes them", async () => {
    const r = await call("thandi", "POST", "/api/v1/data-requests", { type: "export" });
    assert.equal(r.body.userEmail, "thandi@peoples.test");
    const done = await call("admin", "PATCH", `/api/v1/data-requests/${r.body.id}`, { status: "done" });
    assert.equal(done.body.handledById, ids.admin);
    assert.ok(done.body.handledAt);
  });

  test("app switches: admins change them, everyone signed in can read them", async () => {
    const s = await call("admin", "POST", "/api/v1/app-switches", { key: "free_memberships", isOn: true, label: "Free memberships" });
    assert.equal(s.status, 201);
    assert.equal((await call("thandi", "GET", "/api/v1/app-switches/free_memberships")).body.isOn, true);
    assert.equal((await call("thandi", "PATCH", "/api/v1/app-switches/free_memberships", { isOn: false })).status, 403);
  });
});

describe("documentation", () => {
  test("/openapi.json describes every endpoint", async () => {
    const doc = (await call(null, "GET", "/openapi.json")).body;
    assert.equal(doc.openapi, "3.1.0");
    assert.ok(doc.paths["/api/v1/consultations/{id}/finalize"].post);
    assert.ok(doc.paths["/api/v1/face-scans"].post.requestBody);
  });
});

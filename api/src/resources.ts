// Every table the app reads and writes, described once. crud.ts turns each entry into
// REST endpoints; openapi.ts turns each entry into API documentation.
//
// Access in short:
//   member  - their own records only (enforced by the `owner` column)
//   nurse   - clinical records they need for care; every view is written to staff_access_log
//   admin   - everything
//   public  - only the plan catalogue (and sick-note verification, in workflows.ts)
import { z } from "zod";
import * as codes from "./codes.js";
import type { Ctx, Resource } from "./crud.js";
import { ApiError, forbidden } from "./errors.js";
import * as People from "./dto/people.js";
import * as Plans from "./dto/plans.js";
import * as Health from "./dto/health.js";
import * as Care from "./dto/care.js";
import * as Pharmacy from "./dto/pharmacy.js";
import * as Privacy from "./dto/privacy.js";

type Data = Record<string, unknown>;
const rule = (message: string) => new ApiError(422, "rule_violation", message);
const now = () => new Date().toISOString();

const MEMBER = ["member", "admin"] as const;
const CLINICAL_READ = ["member", "nurse", "admin"] as const;
const STAFF = ["nurse", "admin"] as const;
const ADMIN = ["admin"] as const;

async function one(ctx: Ctx, sql: string, params: unknown[]): Promise<Data | undefined> {
  return (await ctx.tx.query(sql, params)).rows[0];
}

async function staffSnapshot(ctx: Ctx, staffId: string) {
  const s = await one(ctx, "SELECT full_name, title, may_prescribe, active FROM peoples.staff_member WHERE id = $1", [staffId]);
  if (!s) throw rule("That nurse does not exist");
  return s;
}

export const resources: Resource[] = [
  // ------------------------------------------------------------ people and access
  {
    name: "User", path: "users", table: "app_user", tag: "People",
    description: "Accounts. Members manage their own account through /me.",
    access: { list: ADMIN, read: ADMIN, create: ADMIN, update: ADMIN, delete: ADMIN },
    createDto: People.UserCreateDto, updateDto: People.UserUpdateDto, readDto: People.UserDto,
    filters: ["role", "email"],
  },
  {
    name: "Address", path: "addresses", table: "address", tag: "People",
    description: "Saved home and delivery addresses, with the map pin and driver directions.",
    owner: "user_id",
    access: { list: CLINICAL_READ, read: CLINICAL_READ, create: MEMBER, update: MEMBER, delete: MEMBER },
    createDto: People.AddressCreateDto, updateDto: People.AddressUpdateDto, readDto: People.AddressDto,
    filters: ["userId", "kind"], auditNurseReads: true,
    exclusiveDefault: { column: "is_default", scope: ["user_id", "kind"] },
  },
  {
    name: "Nurse", path: "staff", table: "staff_member", tag: "People",
    description: "Nurses and their Nurse IDs (PN-XXXX).",
    access: { list: STAFF, read: STAFF, create: ADMIN, update: ADMIN, delete: ADMIN },
    createDto: People.StaffCreateDto, updateDto: People.StaffUpdateDto, readDto: People.StaffDto,
    filters: ["active"], orderBy: "t.full_name",
  },
  {
    name: "Shift", path: "shifts", table: "staff_shift", tag: "People",
    description: "When each nurse is on duty.",
    access: { list: STAFF, read: STAFF, create: ADMIN, update: ADMIN, delete: ADMIN },
    createDto: People.ShiftCreateDto, updateDto: People.ShiftUpdateDto, readDto: People.ShiftDto,
    filters: ["staffId"], orderBy: "t.starts_at",
    beforeUpdate: (_ctx, data, existing) => {
      const starts = new Date((data.startsAt as string) ?? (existing.starts_at as Date));
      const ends = new Date((data.endsAt as string) ?? (existing.ends_at as Date));
      if (ends <= starts) throw rule("A shift must end after it starts");
      return data;
    },
  },

  // ------------------------------------------------------------ plans and payments
  {
    name: "Plan", path: "plans", table: "health_plan", tag: "Plans and payments",
    description: "The plan catalogue shown on the pricing page.",
    access: { list: ["public"], read: ["public"], create: ADMIN, update: ADMIN, delete: ADMIN },
    createDto: Plans.PlanCreateDto, updateDto: Plans.PlanUpdateDto, readDto: Plans.PlanDto,
    children: [{ key: "features", table: "health_plan_feature", fk: "plan_id", mode: "strings", column: "feature", position: "position" }],
    orderBy: "t.sort_order, t.price_monthly",
  },
  {
    name: "Membership", path: "memberships", table: "membership", tag: "Plans and payments",
    description: "A member's plan. The plan's name and price are copied in when they join, so later price changes don't rewrite history.",
    owner: "user_id",
    access: { list: MEMBER, read: MEMBER, create: MEMBER, update: MEMBER, delete: ADMIN },
    createDto: Plans.MembershipCreateDto, updateDto: Plans.MembershipUpdateDto, readDto: Plans.MembershipDto,
    filters: ["userId", "status"], memberFields: ["status"],
    beforeCreate: async (ctx, data) => {
      const plan = await one(ctx, "SELECT name, tier, price_monthly, currency, consult_credits FROM peoples.health_plan WHERE id = $1", [data.planId]);
      if (!plan) throw rule("That plan does not exist");
      return { ...data, planName: plan.name, tier: plan.tier, priceMonthly: plan.price_monthly,
               currency: plan.currency, consultCredits: plan.consult_credits, memberNumber: codes.memberNumber(), status: "active" };
    },
    beforeUpdate: (ctx, data) => {
      if (ctx.caller.role === "member" && data.status !== undefined && data.status !== "cancelled") {
        throw forbidden("Members can only cancel a membership");
      }
      return data;
    },
  },
  {
    name: "Payment method", path: "payment-methods", table: "payment_method", tag: "Plans and payments",
    description: "Saved ways to pay. Only a label and the last 4 digits are stored, never a full card number.",
    owner: "user_id",
    access: { list: MEMBER, read: MEMBER, create: MEMBER, update: MEMBER, delete: MEMBER },
    createDto: Plans.PaymentMethodCreateDto, updateDto: Plans.PaymentMethodUpdateDto, readDto: Plans.PaymentMethodDto,
    exclusiveDefault: { column: "is_default", scope: ["user_id"] },
  },
  {
    name: "Payment", path: "payment-intents", table: "payment_intent", tag: "Plans and payments",
    description: "Payments. Created by the server and updated from PayFast notifications; read-only here.",
    owner: "user_id",
    access: { list: MEMBER, read: MEMBER },
    readDto: Plans.PaymentIntentDto, filters: ["status"],
  },

  // ------------------------------------------------------------ face scan and symptoms
  {
    name: "Face scan", path: "face-scans", table: "face_scan", tag: "Face scan and symptoms",
    description: "A face scan with its vital signs, VivaScore results, observations and indicators.",
    owner: "user_id",
    access: { list: CLINICAL_READ, read: CLINICAL_READ, create: MEMBER, update: ADMIN, delete: MEMBER },
    createDto: Health.FaceScanCreateDto, updateDto: Health.FaceScanUpdateDto, readDto: Health.FaceScanDto,
    children: [
      { key: "results", table: "face_scan_result", fk: "face_scan_id", mode: "rows" },
      { key: "observations", table: "face_scan_observation", fk: "face_scan_id", mode: "rows" },
      { key: "indicators", table: "face_scan_indicator", fk: "face_scan_id", mode: "rows" },
    ],
    filters: ["userId"], auditNurseReads: true,
  },
  {
    name: "VivaScore link", path: "vivascore-profiles", table: "vivascore_profile", tag: "Face scan and symptoms",
    description: "Links a member to their VivaScore profile. Managed by the server.",
    owner: "user_id",
    access: { list: MEMBER, read: MEMBER },
    readDto: Health.VivaScoreProfileDto,
  },
  {
    name: "Symptom check", path: "symptom-sessions", table: "symptom_session", tag: "Face scan and symptoms",
    description: "A conversation with Ayo, the symptom checker, with its summary, urgency and red flags.",
    owner: "user_id",
    access: { list: CLINICAL_READ, read: CLINICAL_READ, create: MEMBER, update: MEMBER, delete: MEMBER },
    createDto: Health.SymptomSessionCreateDto, updateDto: Health.SymptomSessionUpdateDto, readDto: Health.SymptomSessionDto,
    children: [
      { key: "messages", table: "symptom_message", fk: "session_id", mode: "rows", position: "position" },
      { key: "possibleConditions", table: "symptom_possible_condition", fk: "session_id", mode: "rows" },
      { key: "redFlags", table: "symptom_red_flag", fk: "session_id", mode: "strings", column: "flag" },
    ],
    filters: ["userId", "status", "urgency"], auditNurseReads: true,
    beforeCreate: async (ctx, data) => {
      if (data.faceScanId) {
        const scan = await one(ctx, "SELECT user_id FROM peoples.face_scan WHERE id = $1", [data.faceScanId]);
        if (!scan || scan.user_id !== data.userId) throw rule("That face scan belongs to someone else");
      }
      return data;
    },
  },

  // ------------------------------------------------------------ consultations and care
  {
    name: "Consultation", path: "consultations", table: "consultation", tag: "Consultations and care",
    description: "A video visit with a nurse, including the nurse's summary, care notes and any referral.",
    owner: "member_id",
    access: { list: CLINICAL_READ, read: CLINICAL_READ, create: MEMBER, update: CLINICAL_READ, delete: ADMIN },
    createDto: Care.ConsultationCreateDto, updateDto: Care.ConsultationUpdateDto, readDto: Care.ConsultationDto,
    children: [{ key: "referral", table: "referral", fk: "consultation_id", mode: "single" }],
    filters: ["memberId", "nurseId", "status"], orderBy: "t.scheduled_at DESC",
    memberFields: ["memberJoinedAt", "status"], auditNurseReads: true,
    beforeCreate: async (ctx, data) => {
      if (data.symptomSessionId) {
        const s = await one(ctx, "SELECT user_id FROM peoples.symptom_session WHERE id = $1", [data.symptomSessionId]);
        if (!s || s.user_id !== data.memberId) throw rule("That symptom check belongs to someone else");
      }
      return { ...data, roomCode: codes.roomCode(), status: "scheduled" };
    },
    beforeUpdate: async (ctx, data, existing) => {
      const { caller } = ctx;
      if (caller.role === "member") {
        if (data.status !== undefined && data.status !== "cancelled") throw forbidden("Members can only cancel a visit");
        return data;
      }
      const out = { ...data };
      // The nurse taking the visit: explicit, or whoever opens it when it goes live.
      const nurseId = (out.nurseId as string | undefined)
        ?? (out.status === "live" && !existing.nurse_id && caller.staffId ? caller.staffId : undefined);
      if (nurseId) {
        const s = await staffSnapshot(ctx, nurseId);
        Object.assign(out, { nurseId, nurseName: s.full_name, nurseTitle: s.title });
      }
      if (out.status === "live" && !existing.went_live_at) out.wentLiveAt = now();
      if (out.emergencyReferral === true && !existing.emergency_referral_at) out.emergencyReferralAt = now();
      if (out.referral) out.referral = { ...(out.referral as Data), referredById: caller.staffId, referredAt: now() };
      return out;
    },
  },
  {
    name: "Prescription", path: "prescriptions", table: "prescription", tag: "Consultations and care",
    description: "Medicines a nurse prescribes. Only nurses allowed to prescribe can issue one.",
    owner: "member_id",
    access: { list: CLINICAL_READ, read: CLINICAL_READ, create: ["nurse"], update: CLINICAL_READ, delete: ADMIN },
    createDto: Care.PrescriptionCreateDto, updateDto: Care.PrescriptionUpdateDto, readDto: Care.PrescriptionDto,
    children: [{ key: "items", table: "prescription_item", fk: "prescription_id", mode: "rows" }],
    filters: ["memberId", "consultationId", "status"], memberFields: ["status"], auditNurseReads: true,
    beforeCreate: async (ctx, data) => {
      const s = await staffSnapshot(ctx, ctx.caller.staffId!);
      if (!s.may_prescribe) throw forbidden("You are not set up to prescribe");
      if (data.consultationId) {
        const c = await one(ctx, "SELECT member_id FROM peoples.consultation WHERE id = $1", [data.consultationId]);
        if (!c || c.member_id !== data.memberId) throw rule("That visit is for a different member");
      }
      return { ...data, issuedByStaffId: ctx.caller.staffId, issuedByName: s.full_name, status: "issued" };
    },
    beforeUpdate: (ctx, data) => {
      if (ctx.caller.role === "member" && data.status !== undefined && data.status !== "confirmed") {
        throw forbidden("Members can only confirm a prescription");
      }
      return data;
    },
  },
  {
    name: "Sick note", path: "sick-notes", table: "sick_note", tag: "Consultations and care",
    description: "Sick notes. Each has a verification code an employer can check at /sick-notes/verify/{code}.",
    owner: "member_id",
    access: { list: CLINICAL_READ, read: CLINICAL_READ, create: ["nurse"], delete: ADMIN },
    createDto: Care.SickNoteCreateDto, readDto: Care.SickNoteDto,
    filters: ["memberId", "consultationId"], auditNurseReads: true,
    beforeCreate: async (ctx, data) => {
      const c = await one(ctx, "SELECT member_id FROM peoples.consultation WHERE id = $1", [data.consultationId]);
      if (!c) throw rule("That visit does not exist");
      const s = await staffSnapshot(ctx, ctx.caller.staffId!);
      return { ...data, memberId: c.member_id, issuedByStaffId: ctx.caller.staffId, issuedByName: s.full_name,
               issuedByTitle: s.title, verificationCode: codes.sickNoteCode() };
    },
  },
  {
    name: "Visit rating", path: "visit-ratings", table: "visit_rating", tag: "Consultations and care",
    description: "A member's 1-5 star rating of a finished visit.",
    owner: "member_id",
    access: { list: CLINICAL_READ, read: CLINICAL_READ, create: ["member"], delete: ADMIN },
    createDto: Care.VisitRatingCreateDto, readDto: Care.VisitRatingDto, filters: ["consultationId"],
    beforeCreate: async (ctx, data) => {
      const c = await one(ctx, "SELECT member_id, status FROM peoples.consultation WHERE id = $1", [data.consultationId]);
      if (!c || c.member_id !== data.memberId) throw rule("You can only rate your own visits");
      if (c.status !== "completed") throw rule("You can rate a visit once it has finished");
      return data;
    },
  },
  {
    name: "Free trial", path: "trials", table: "trial", tag: "Consultations and care",
    description: "The member's first free visit. Managed by the server.",
    owner: "user_id",
    access: { list: MEMBER, read: MEMBER },
    readDto: Care.TrialDto,
  },

  // ------------------------------------------------------------ pharmacy and medicines
  {
    name: "Medicine order", path: "medicine-orders", table: "medicine_order", tag: "Pharmacy and medicines",
    description: "Delivery of prescribed medicine, with the delivery address copied in and tracking events.",
    owner: "member_id",
    access: { list: CLINICAL_READ, read: CLINICAL_READ, create: STAFF, update: STAFF, delete: ADMIN },
    createDto: Pharmacy.MedicineOrderCreateDto, updateDto: Pharmacy.MedicineOrderUpdateDto, readDto: Pharmacy.MedicineOrderDto,
    children: [{ key: "events", table: "medicine_order_event", fk: "order_id", mode: "rows" }],
    filters: ["memberId", "prescriptionId"],
    beforeCreate: async (ctx, data) => {
      const p = await one(ctx,
        `SELECT p.member_id, (SELECT count(*)::int FROM peoples.prescription_item i WHERE i.prescription_id = p.id) AS items
           FROM peoples.prescription p WHERE p.id = $1`, [data.prescriptionId]);
      if (!p) throw rule("That prescription does not exist");
      const out: Data = { ...data, memberId: p.member_id, orderNumber: codes.orderNumber(), totalItems: data.totalItems ?? p.items };
      if (data.deliveryAddressId) {
        const a = await one(ctx, "SELECT * FROM peoples.address WHERE id = $1", [data.deliveryAddressId]);
        if (!a || a.user_id !== p.member_id) throw rule("That address belongs to someone else");
        out.deliveryFormatted ??= a.formatted; out.deliveryUnit ??= a.unit ?? undefined;
        out.deliveryDirections ??= a.directions ?? undefined; out.deliveryLat ??= a.lat ?? undefined; out.deliveryLng ??= a.lng ?? undefined;
      }
      return out;
    },
  },
  {
    name: "Medication reminder", path: "medication-reminders", table: "medication_reminder", tag: "Pharmacy and medicines",
    description: "Reminders to take a prescribed medicine at set times each day.",
    owner: "member_id",
    access: { list: CLINICAL_READ, read: CLINICAL_READ, create: MEMBER, update: MEMBER, delete: MEMBER },
    createDto: Pharmacy.MedicationReminderCreateDto, updateDto: Pharmacy.MedicationReminderUpdateDto,
    readDto: Pharmacy.MedicationReminderDto,
    children: [{ key: "times", table: "medication_reminder_time", fk: "reminder_id", mode: "strings", column: "time_of_day" }],
    filters: ["prescriptionId", "active"],
    beforeCreate: async (ctx, data) => {
      const p = await one(ctx, "SELECT member_id FROM peoples.prescription WHERE id = $1", [data.prescriptionId]);
      if (!p) throw rule("That prescription does not exist");
      if (ctx.caller.role === "member" && p.member_id !== data.memberId) throw rule("That prescription belongs to someone else");
      return { ...data, memberId: p.member_id };
    },
  },
  {
    name: "Dose", path: "dose-logs", table: "medication_dose_log", tag: "Pharmacy and medicines",
    description: "Whether each reminded dose was taken or skipped.",
    ownerSql: "(SELECT r.member_id FROM peoples.medication_reminder r WHERE r.id = t.reminder_id)",
    access: { list: CLINICAL_READ, read: CLINICAL_READ, create: MEMBER, update: MEMBER, delete: MEMBER },
    createDto: Pharmacy.DoseLogCreateDto, updateDto: Pharmacy.DoseLogUpdateDto, readDto: Pharmacy.DoseLogDto,
    filters: ["reminderId", "status"], orderBy: "t.scheduled_for DESC",
    beforeCreate: async (ctx, data) => {
      const r = await one(ctx, "SELECT member_id FROM peoples.medication_reminder WHERE id = $1", [data.reminderId]);
      if (!r) throw rule("That reminder does not exist");
      if (ctx.caller.role === "member" && r.member_id !== ctx.caller.userId) throw rule("That reminder belongs to someone else");
      if (data.status === "taken" && !data.takenAt) return { ...data, takenAt: now() };
      return data;
    },
  },

  // ------------------------------------------------------------ privacy, audit and settings
  {
    name: "Consent", path: "consents", table: "consent_record", tag: "Privacy and settings",
    description: "POPIA consent decisions. Append-only: a new record is added each time; records are never edited.",
    owner: "user_id",
    access: { list: MEMBER, read: MEMBER, create: ["member"] },
    createDto: Privacy.ConsentCreateDto, readDto: Privacy.ConsentDto, filters: ["consentType"],
  },
  {
    name: "Data request", path: "data-requests", table: "data_request", tag: "Privacy and settings",
    description: "A member's request to export or delete their data, and how it was handled.",
    owner: "user_id",
    access: { list: MEMBER, read: MEMBER, create: ["member"], update: ADMIN },
    createDto: Privacy.DataRequestCreateDto, updateDto: Privacy.DataRequestUpdateDto, readDto: Privacy.DataRequestDto,
    filters: ["status", "type"],
    beforeCreate: async (ctx, data) => {
      const u = await one(ctx, "SELECT email FROM peoples.app_user WHERE id = $1", [ctx.caller.userId]);
      return { ...data, userEmail: u!.email };
    },
    beforeUpdate: (ctx, data) =>
      data.status === "done" || data.status === "rejected"
        ? { ...data, handledById: ctx.caller.userId, handledAt: now() } : data,
  },
  {
    name: "Access log entry", path: "staff-access-log", table: "staff_access_log", tag: "Privacy and settings",
    description: "Every time a nurse opens a member's health record. Written by the server; admins can read it.",
    access: { list: ADMIN, read: ADMIN },
    readDto: Privacy.StaffAccessLogDto, filters: ["staffId", "consultationId"], orderBy: "t.at DESC",
  },
  {
    name: "App switch", path: "app-switches", table: "app_switch", tag: "Privacy and settings",
    description: "Feature switches, such as free memberships during testing.",
    idColumn: "key", idSchema: z.string().regex(/^[a-z0-9_]{1,64}$/),
    access: { list: ["member", "nurse", "admin"], read: ["member", "nurse", "admin"], create: ADMIN, update: ADMIN, delete: ADMIN },
    createDto: Privacy.AppSwitchCreateDto, updateDto: Privacy.AppSwitchUpdateDto, readDto: Privacy.AppSwitchDto,
    orderBy: "t.key",
    beforeCreate: (ctx, data) => ({ ...data, updatedById: ctx.caller.userId }),
    beforeUpdate: (ctx, data) => ({ ...data, updatedById: ctx.caller.userId }),
  },
];

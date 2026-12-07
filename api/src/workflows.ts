// Endpoints that are more than "save a row": the signed-in member's own account,
// the in-visit chat, finishing a visit in one step, order tracking and public sick-note checks.
import type { FastifyInstance } from "fastify";
import type pg from "pg";
import { z } from "zod";
import { authenticate, type Caller } from "./auth.js";
import * as codes from "./codes.js";
import { callerFor, insertRow, present, shape, updateRow } from "./crud.js";
import { ident, rowToDto, toSnake, withTransaction } from "./db.js";
import { ApiError, forbidden, notFound } from "./errors.js";
import { resources } from "./resources.js";
import * as Care from "./dto/care.js";
import * as People from "./dto/people.js";
import * as Pharmacy from "./dto/pharmacy.js";

type Data = Record<string, unknown>;
const res = (path: string) => resources.find((r) => r.path === path)!;
const IdParam = z.object({ id: z.uuid() });
// PUT /me/profile rejects unknown fields rather than silently ignoring them.
const MemberProfileInput = People.MemberProfileUpsertDto.strict();

export const MeUpdateDto = People.UserCreateDto.pick({ fullName: true, preferredLanguage: true }).partial();
export const MeDto = z.object({
  user: People.UserDto,
  profile: People.MemberProfileDto.nullable(),
  addresses: z.array(People.AddressDto),
  membership: z.unknown().nullable(),
});

/** Simple fixed-window rate limiter (per process) for public endpoints. */
function rateLimiter(max: number, windowMs: number) {
  const hits = new Map<string, { n: number; reset: number }>();
  return (key: string) => {
    const t = Date.now();
    const h = hits.get(key);
    if (!h || h.reset < t) { hits.set(key, { n: 1, reset: t + windowMs }); return; }
    if (++h.n > max) throw new ApiError(429, "too_many_requests", "Too many checks. Try again in a minute");
  };
}

async function consultationFor(q: pg.Pool | pg.PoolClient, caller: Caller, id: string, lock = false) {
  const { rows } = await q.query(`SELECT * FROM peoples.consultation WHERE id = $1${lock ? " FOR UPDATE" : ""}`, [id]);
  const c = rows[0];
  if (!c || (caller.role === "member" && c.member_id !== caller.userId)) throw notFound("Consultation");
  return c;
}

export function registerWorkflows(app: FastifyInstance, pool: pg.Pool) {
  // ---------------------------------------------------------------- health check
  app.get("/health", async () => {
    await pool.query("SELECT 1");
    return { ok: true };
  });

  // ---------------------------------------------------------------- the signed-in user
  app.get("/api/v1/me", async (req) => {
    const caller = await authenticate(req, pool);
    const [u, p, a, m] = await Promise.all([
      pool.query("SELECT * FROM peoples.app_user WHERE id = $1", [caller.userId]),
      pool.query("SELECT * FROM peoples.member_profile WHERE user_id = $1", [caller.userId]),
      pool.query("SELECT * FROM peoples.address WHERE user_id = $1 ORDER BY is_default DESC, created_at", [caller.userId]),
      pool.query("SELECT * FROM peoples.membership WHERE user_id = $1 AND status = 'active'", [caller.userId]),
    ]);
    return {
      user: shape(People.UserDto, rowToDto(u.rows[0])),
      profile: p.rows[0] ? shape(People.MemberProfileDto, rowToDto(p.rows[0])) : null,
      addresses: a.rows.map((r) => shape(People.AddressDto, rowToDto(r))),
      membership: m.rows[0] ? (await present(pool, res("memberships"), m.rows))[0] : null,
    };
  });

  app.patch("/api/v1/me", async (req) => {
    const caller = await authenticate(req, pool);
    const sent = (req.body ?? {}) as Data;
    const parsed = MeUpdateDto.parse(sent) as Data;
    const data = Object.fromEntries(Object.entries(parsed).filter(([k]) => k in sent)); // never reset unsent fields
    const row = await updateRow(pool, "app_user", "id", caller.userId, data);
    return shape(People.UserDto, rowToDto(row));
  });

  app.get("/api/v1/me/profile", async (req) => {
    const caller = await authenticate(req, pool);
    const { rows } = await pool.query("SELECT * FROM peoples.member_profile WHERE user_id = $1", [caller.userId]);
    if (!rows[0]) throw notFound("Profile");
    return shape(People.MemberProfileDto, rowToDto(rows[0]));
  });

  app.put("/api/v1/me/profile", async (req) => {
    const caller = await authenticate(req, pool);
    const data = MemberProfileInput.parse(req.body ?? {}) as Data;
    const cols = Object.keys(data).filter((k) => data[k] !== undefined);
    const vals = cols.map((k) => data[k]);
    const names = cols.map((k) => ident(toSnake(k)));
    const sql = `INSERT INTO peoples.member_profile (user_id${names.map((n) => ", " + n).join("")})
                 VALUES ($1${vals.map((_, i) => `, $${i + 2}`).join("")})
                 ON CONFLICT (user_id) DO ${names.length ? `UPDATE SET ${names.map((n) => `${n} = EXCLUDED.${n}`).join(", ")}` : "NOTHING"}
                 RETURNING *`;
    let row = (await pool.query(sql, [caller.userId, ...vals])).rows[0];
    if (!row) row = (await pool.query("SELECT * FROM peoples.member_profile WHERE user_id = $1", [caller.userId])).rows[0];
    return shape(People.MemberProfileDto, rowToDto(row));
  });

  // ---------------------------------------------------------------- in-visit chat
  app.get("/api/v1/consultations/:id/messages", async (req) => {
    const caller = await callerFor(req, pool, ["member", "nurse", "admin"]);
    const { id } = IdParam.parse(req.params);
    await consultationFor(pool, caller!, id);
    const { rows } = await pool.query(
      "SELECT * FROM peoples.consult_message WHERE consultation_id = $1 ORDER BY created_at", [id]);
    return { data: rows.map((r) => shape(Care.ConsultMessageDto, rowToDto(r))) };
  });

  app.post("/api/v1/consultations/:id/messages", async (req, reply) => {
    const caller = (await callerFor(req, pool, ["member", "nurse"]))!;
    const { id } = IdParam.parse(req.params);
    const { body } = Care.ConsultMessageCreateDto.parse(req.body ?? {});
    const c = await consultationFor(pool, caller, id);
    if (c.status === "cancelled") throw new ApiError(422, "rule_violation", "This visit was cancelled");
    // Who is speaking is decided by the server, never by the client.
    const isMember = caller.role === "member";
    const who = isMember
      ? (await pool.query("SELECT full_name FROM peoples.app_user WHERE id = $1", [caller.userId])).rows[0]
      : (await pool.query("SELECT full_name FROM peoples.staff_member WHERE id = $1", [caller.staffId])).rows[0];
    const row = await insertRow(pool, "consult_message", {
      consultationId: id, senderUserId: caller.userId, senderRole: isMember ? "member" : "nurse",
      senderName: who?.full_name ?? null, body,
    });
    return reply.status(201).send(shape(Care.ConsultMessageDto, rowToDto(row)));
  });

  // ---------------------------------------------------------------- finish a visit in one step
  app.post("/api/v1/consultations/:id/finalize", async (req) => {
    const caller = (await callerFor(req, pool, ["nurse"]))!;
    const { id } = IdParam.parse(req.params);
    const input = Care.FinalizeConsultationDto.parse(req.body ?? {});
    return withTransaction(pool, async (tx) => {
      const c = await consultationFor(tx, caller, id, true);
      if (c.status === "completed") throw new ApiError(409, "conflict", "This visit has already been finished");
      if (c.status === "cancelled") throw new ApiError(422, "rule_violation", "This visit was cancelled");
      const nurse = (await tx.query("SELECT full_name, title, may_prescribe FROM peoples.staff_member WHERE id = $1", [caller.staffId])).rows[0];
      if (input.prescription && !nurse.may_prescribe) throw forbidden("You are not set up to prescribe");

      const consult = await updateRow(tx, "consultation", "id", id, {
        status: "completed", summary: input.summary, careNotes: input.careNotes,
        nurseId: c.nurse_id ?? caller.staffId, nurseName: c.nurse_name ?? nurse.full_name, nurseTitle: c.nurse_title ?? nurse.title,
      });
      if (input.referral) {
        await tx.query("DELETE FROM peoples.referral WHERE consultation_id = $1", [id]);
        await insertRow(tx, "referral", { ...input.referral, consultationId: id, referredById: caller.staffId });
      }
      let prescription: Data | null = null;
      if (input.prescription) {
        const p = await insertRow(tx, "prescription", {
          consultationId: id, memberId: c.member_id, notes: input.prescription.notes,
          issuedByStaffId: caller.staffId, issuedByName: nurse.full_name,
        });
        for (const item of input.prescription.items) await insertRow(tx, "prescription_item", { ...item, prescriptionId: p.id });
        prescription = (await present(tx, res("prescriptions"), [p]))[0];
      }
      let sickNote: Data | null = null;
      if (input.sickNote) {
        if (input.sickNote.toDate < input.sickNote.fromDate) throw new ApiError(422, "rule_violation", "End date must be on or after the start date");
        const s = await insertRow(tx, "sick_note", {
          ...input.sickNote, consultationId: id, memberId: c.member_id, issuedByStaffId: caller.staffId,
          issuedByName: nurse.full_name, issuedByTitle: nurse.title, verificationCode: codes.sickNoteCode(),
        });
        sickNote = (await present(tx, res("sick-notes"), [s]))[0];
      }
      await tx.query(
        "INSERT INTO peoples.staff_access_log (staff_id, staff_email, action, consultation_id) VALUES ($1, $2, 'finalize_consultation', $3)",
        [caller.staffId, caller.email ?? null, id]);
      return { consultation: (await present(tx, res("consultations"), [consult]))[0], prescription, sickNote };
    });
  });

  // ---------------------------------------------------------------- order tracking
  app.post("/api/v1/medicine-orders/:id/events", async (req, reply) => {
    await callerFor(req, pool, ["nurse", "admin"]);
    const { id } = IdParam.parse(req.params);
    const event = Pharmacy.OrderEventDto.parse(req.body ?? {});
    const exists = await pool.query("SELECT 1 FROM peoples.medicine_order WHERE id = $1", [id]);
    if (!exists.rowCount) throw notFound("Medicine order");
    const row = await insertRow(pool, "medicine_order_event", { ...event, orderId: id });
    const dto = rowToDto<Data>(row);
    return reply.status(201).send({ label: dto.label, detail: dto.detail ?? undefined, at: dto.at });
  });

  // ---------------------------------------------------------------- public sick-note check
  const limit = rateLimiter(20, 60_000);
  app.get("/api/v1/sick-notes/verify/:code", async (req) => {
    limit(req.ip);
    const { code } = z.object({ code: z.string().trim().toUpperCase().max(40) }).parse(req.params);
    const { rows } = await pool.query(
      "SELECT from_date, to_date, issued_by_name, issued_by_title, issued_at FROM peoples.sick_note WHERE verification_code = $1", [code]);
    // Only what an employer needs; never the member's name or health details (POPIA).
    if (!rows[0]) return { valid: false };
    return { valid: true, ...shape(Care.SickNoteVerificationDto, rowToDto(rows[0])) };
  });
}


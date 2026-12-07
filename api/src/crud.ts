// The CRUD engine. Each table is described once (see resources.ts) and this file turns that
// description into five REST endpoints that persist and retrieve it:
//
//   GET    /api/v1/<path>        list (paged, filterable)
//   GET    /api/v1/<path>/:id    read one
//   POST   /api/v1/<path>        create (validated by the create DTO)
//   PATCH  /api/v1/<path>/:id    update (validated by the update DTO)
//   DELETE /api/v1/<path>/:id    delete
//
// Rules applied to every endpoint:
//  * Who may call it comes from `access` (public, member, nurse, admin).
//  * Members only ever see and change their own rows (the `owner` column is forced to them).
//  * Child lists (scan results, chat messages, prescription items, ...) are written in the
//    same transaction as the parent and returned nested inside it.
//  * Nurse reads of member health records are written to staff_access_log (POPIA).
import type { FastifyInstance, FastifyRequest } from "fastify";
import type pg from "pg";
import { z } from "zod";
import { authenticate, type Caller, type Role } from "./auth.js";
import { ident, rowToDto, toCamel, toSnake, withTransaction, type Queryable } from "./db.js";
import { ApiError, forbidden, notFound } from "./errors.js";

export type Action = "list" | "read" | "create" | "update" | "delete";
export type Who = "public" | Role;
type Data = Record<string, unknown>;

export interface ChildSpec {
  key: string;                  // field name in the DTO, e.g. "items"
  table: string;                // child table
  fk: string;                   // column pointing at the parent
  mode: "rows" | "strings" | "single";
  column?: string;              // for "strings": the column holding each string
  position?: string;            // column that stores list order, if any
}

export interface Ctx { tx: pg.PoolClient; caller: Caller }

export interface Resource {
  name: string;                 // singular label used in messages and the audit log
  path: string;                 // URL segment, e.g. "face-scans"
  table: string;
  tag: string;                  // OpenAPI group
  description: string;
  idColumn?: string;            // default "id" (uuid)
  idSchema?: z.ZodType<string>;
  owner?: string;               // column holding the member's user id
  ownerSql?: string;            // ...or an SQL expression over alias t (for indirect ownership)
  access: Partial<Record<Action, readonly Who[]>>;
  createDto?: z.ZodType;
  updateDto?: z.ZodType;
  readDto: z.ZodObject<any>;
  children?: ChildSpec[];
  filters?: string[];           // camelCase columns accepted as ?query filters
  orderBy?: string;             // default "created_at DESC"
  memberFields?: string[];      // fields a member may change on update (others: forbidden)
  exclusiveDefault?: { column: string; scope: string[] }; // only one row may have column = true
  auditNurseReads?: boolean;
  beforeCreate?: (ctx: Ctx, data: Data) => Promise<Data> | Data;
  beforeUpdate?: (ctx: Ctx, data: Data, existing: Data) => Promise<Data> | Data;
}

const PREFIX = "/api/v1";
const T = (table: string) => `peoples.${ident(table)}`;

// ---------------------------------------------------------------- helpers

export async function callerFor(req: FastifyRequest, pool: pg.Pool, who: readonly Who[] | undefined): Promise<Caller | null> {
  if (!who || who.length === 0) throw new ApiError(405, "not_allowed", "This action is not available");
  const isPublic = who.includes("public");
  if (isPublic && !req.headers.authorization) return null;
  const caller = await authenticate(req, pool);
  if (!isPublic && !who.includes(caller.role)) throw forbidden();
  return caller;
}

function ownerExpr(res: Resource) {
  if (res.ownerSql) return res.ownerSql;
  return res.owner ? `t.${ident(res.owner)}` : null;
}

/** Members are limited to their own rows; staff see everything. */
function scope(res: Resource, caller: Caller | null, params: unknown[]): string {
  const expr = ownerExpr(res);
  if (!expr || !caller || caller.role !== "member") return "";
  params.push(caller.userId);
  return ` AND (${expr}) = $${params.length}`;
}

/** Keep only the fields the read DTO declares, and drop nulls the DTO doesn't allow. */
export function shape(dto: z.ZodObject<any>, obj: Data): Data {
  const out: Data = {};
  for (const [k, schema] of Object.entries(dto.shape as Record<string, z.ZodType>)) {
    if (!(k in obj)) continue;
    const v = obj[k];
    if (v === null && !schema.safeParse(null).success) continue;
    out[k] = v;
  }
  return out;
}

export async function insertRow(q: Queryable, table: string, camel: Data): Promise<Data> {
  const cols: string[] = []; const vals: unknown[] = [];
  for (const [k, v] of Object.entries(camel)) {
    if (v === undefined) continue;
    cols.push(ident(toSnake(k))); vals.push(v);
  }
  const sql = cols.length
    ? `INSERT INTO ${T(table)} (${cols.join(", ")}) VALUES (${vals.map((_, i) => `$${i + 1}`).join(", ")}) RETURNING *`
    : `INSERT INTO ${T(table)} DEFAULT VALUES RETURNING *`;
  return (await q.query(sql, vals)).rows[0];
}

export async function updateRow(q: Queryable, table: string, idColumn: string, id: unknown, camel: Data): Promise<Data> {
  const sets: string[] = []; const vals: unknown[] = [];
  for (const [k, v] of Object.entries(camel)) {
    if (v === undefined) continue;
    vals.push(v); sets.push(`${ident(toSnake(k))} = $${vals.length}`);
  }
  vals.push(id);
  const sql = sets.length
    ? `UPDATE ${T(table)} SET ${sets.join(", ")} WHERE ${ident(idColumn)} = $${vals.length} RETURNING *`
    : `SELECT * FROM ${T(table)} WHERE ${ident(idColumn)} = $${vals.length}`;
  return (await q.query(sql, vals)).rows[0];
}

const STRIP_FROM_CHILD = new Set(["id", "createdAt", "updatedAt"]);

async function loadChildren(q: Queryable, res: Resource, parents: Data[]) {
  if (!res.children?.length || parents.length === 0) return;
  const ids = parents.map((p) => p.id);
  for (const c of res.children) {
    const order = c.position ? ident(c.position) : "created_at";
    const { rows } = await q.query(
      `SELECT * FROM ${T(c.table)} WHERE ${ident(c.fk)} = ANY($1::uuid[]) ORDER BY ${order}, created_at`, [ids]);
    const byParent = new Map<unknown, Data[]>();
    for (const r of rows) {
      const list = byParent.get(r[c.fk]) ?? [];
      list.push(r); byParent.set(r[c.fk], list);
    }
    for (const p of parents) {
      const list = byParent.get(p.id) ?? [];
      const clean = (r: Data) => {
        const d = rowToDto<Data>(r);
        for (const k of [...STRIP_FROM_CHILD, toCamel(c.fk), c.position ? toCamel(c.position) : ""]) delete d[k];
        for (const k of Object.keys(d)) if (d[k] === null) delete d[k];
        return d;
      };
      p[c.key] = c.mode === "strings" ? list.map((r) => r[c.column!])
        : c.mode === "single" ? (list[0] ? clean(list[0]) : null)
        : list.map(clean);
    }
  }
}

async function writeChildren(q: Queryable, res: Resource, parentId: unknown, data: Data, replace: boolean) {
  for (const c of res.children ?? []) {
    if (!(c.key in data) || data[c.key] === undefined) continue;
    if (replace) await q.query(`DELETE FROM ${T(c.table)} WHERE ${ident(c.fk)} = $1`, [parentId]);
    const value = data[c.key];
    const items: unknown[] = c.mode === "single" ? (value ? [value] : []) : (value as unknown[]);
    for (const [i, item] of items.entries()) {
      const row: Data = { [toCamel(c.fk)]: parentId };
      if (c.position) row[toCamel(c.position)] = i;
      if (c.mode === "strings") row[toCamel(c.column!)] = item;
      else Object.assign(row, item as Data);
      await insertRow(q, c.table, row);
    }
  }
}

const splitChildren = (res: Resource, data: Data) => {
  const own: Data = {};
  const keys = new Set((res.children ?? []).map((c) => c.key));
  for (const [k, v] of Object.entries(data)) if (!keys.has(k)) own[k] = v;
  return own;
};

async function logNurseAccess(q: Queryable, caller: Caller, action: string, consultationId: unknown) {
  if (caller.role !== "nurse") return;
  await q.query(
    `INSERT INTO peoples.staff_access_log (staff_id, staff_email, action, consultation_id) VALUES ($1, $2, $3, $4)`,
    [caller.staffId, caller.email ?? null, action, consultationId ?? null]);
}

async function fetchOne(q: Queryable, res: Resource, caller: Caller | null, id: unknown, lock = false): Promise<Data> {
  const params: unknown[] = [id];
  const sql = `SELECT t.* FROM ${T(res.table)} t WHERE t.${ident(res.idColumn ?? "id")} = $1${scope(res, caller, params)}${lock ? " FOR UPDATE OF t" : ""}`;
  const row = (await q.query(sql, params)).rows[0];
  if (!row) throw notFound(res.name);
  return row;
}

export async function present(q: Queryable, res: Resource, rows: Data[]): Promise<Data[]> {
  const dtos = rows.map((r) => rowToDto<Data>(r));
  await loadChildren(q, res, dtos);
  return dtos.map((d) => shape(res.readDto, d));
}

const ListQuery = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

// ---------------------------------------------------------------- routes

export function registerResource(app: FastifyInstance, pool: pg.Pool, res: Resource) {
  const base = `${PREFIX}/${res.path}`;
  const idCol = res.idColumn ?? "id";
  const parseId = (req: FastifyRequest) => (res.idSchema ?? z.uuid()).parse((req.params as Data).id);

  if (res.access.list) app.get(base, async (req) => {
    const caller = await callerFor(req, pool, res.access.list);
    const query = req.query as Data;
    const { limit, offset } = ListQuery.parse(query);
    const params: unknown[] = [];
    let where = "TRUE" + scope(res, caller, params);
    for (const f of res.filters ?? []) {
      if (query[f] === undefined || query[f] === "") continue;
      params.push(query[f]);
      where += ` AND t.${ident(toSnake(f))} = $${params.length}`;
    }
    params.push(limit, offset);
    const { rows } = await pool.query(
      `SELECT t.*, count(*) OVER () AS __total FROM ${T(res.table)} t WHERE ${where}
        ORDER BY ${res.orderBy ?? "t.created_at DESC"} LIMIT $${params.length - 1} OFFSET $${params.length}`, params);
    const total = rows.length ? Number(rows[0].__total) : 0;
    return { data: await present(pool, res, rows), total, limit, offset };
  });

  if (res.access.read) app.get(`${base}/:id`, async (req) => {
    const caller = await callerFor(req, pool, res.access.read);
    const row = await fetchOne(pool, res, caller, parseId(req));
    if (caller && res.auditNurseReads) {
      await logNurseAccess(pool, caller, `view_${res.table}`, res.table === "consultation" ? row.id : row.consultation_id);
    }
    return (await present(pool, res, [row]))[0];
  });

  if (res.access.create && res.createDto) app.post(base, async (req, reply) => {
    const caller = await callerFor(req, pool, res.access.create);
    if (!caller) throw new ApiError(401, "unauthenticated", "Sign in first");
    let data = res.createDto!.parse(req.body ?? {}) as Data;
    if (res.owner) {
      const key = toCamel(res.owner);
      if (caller.role === "member" || data[key] === undefined) data[key] = caller.userId;
    }
    const created = await withTransaction(pool, async (tx) => {
      if (res.beforeCreate) data = await res.beforeCreate({ tx, caller }, data);
      const own = splitChildren(res, data);
      if (res.exclusiveDefault && own[toCamel(res.exclusiveDefault.column)] === true) {
        await clearOtherDefaults(tx, res, own, null);
      }
      const row = await insertRow(tx, res.table, own);
      await writeChildren(tx, res, row[idCol], data, false);
      return (await present(tx, res, [row]))[0];
    });
    return reply.status(201).send(created);
  });

  if (res.access.update && res.updateDto) app.patch(`${base}/:id`, async (req) => {
    const caller = await callerFor(req, pool, res.access.update);
    if (!caller) throw new ApiError(401, "unauthenticated", "Sign in first");
    const id = parseId(req);
    // Update DTOs reuse the create DTOs' fields, defaults included; keep only the fields the
    // caller actually sent, so a PATCH never resets anything it didn't mention.
    const sent = (req.body ?? {}) as Data;
    const parsed = res.updateDto!.parse(sent) as Data;
    let data: Data = Object.fromEntries(Object.entries(parsed).filter(([k]) => k in sent));
    if (caller.role === "member" && res.memberFields) {
      const blocked = Object.keys(data).filter((k) => data[k] !== undefined && !res.memberFields!.includes(k));
      if (blocked.length) throw forbidden(`Members can't change: ${blocked.join(", ")}`);
    }
    return withTransaction(pool, async (tx) => {
      const existing = await fetchOne(tx, res, caller, id, true);
      if (res.beforeUpdate) data = await res.beforeUpdate({ tx, caller }, data, existing);
      const own = splitChildren(res, data);
      if (res.owner) delete own[toCamel(res.owner)]; // ownership never moves
      if (res.exclusiveDefault && own[toCamel(res.exclusiveDefault.column)] === true) {
        await clearOtherDefaults(tx, res, { ...rowToDto(existing), ...own }, id);
      }
      const row = await updateRow(tx, res.table, idCol, id, own);
      await writeChildren(tx, res, row[idCol], data, true);
      return (await present(tx, res, [row]))[0];
    });
  });

  if (res.access.delete) app.delete(`${base}/:id`, async (req, reply) => {
    const caller = await callerFor(req, pool, res.access.delete);
    const id = parseId(req);
    await withTransaction(pool, async (tx) => {
      await fetchOne(tx, res, caller, id, true);
      await tx.query(`DELETE FROM ${T(res.table)} WHERE ${ident(idCol)} = $1`, [id]);
    });
    return reply.status(204).send();
  });
}

async function clearOtherDefaults(q: Queryable, res: Resource, merged: Data, exceptId: unknown) {
  const { column, scope: cols } = res.exclusiveDefault!;
  const params: unknown[] = [];
  const conds = cols.map((c) => { params.push(merged[toCamel(c)]); return `${ident(c)} = $${params.length}`; });
  if (exceptId) { params.push(exceptId); conds.push(`id <> $${params.length}`); }
  await q.query(`UPDATE ${T(res.table)} SET ${ident(column)} = false WHERE ${ident(column)} AND ${conds.join(" AND ")}`, params);
}

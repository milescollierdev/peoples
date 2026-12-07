// Authentication: Bearer JWT (HS256 in development; swap verifyToken() for your identity
// provider's JWKS in production). Claims: sub = app_user.id, role = member | nurse | admin.
import { SignJWT, jwtVerify } from "jose";
import type { FastifyRequest } from "fastify";
import type pg from "pg";
import { ApiError } from "./errors.js";

export type Role = "member" | "nurse" | "admin";
export interface Caller { userId: string; role: Role; staffId: string | null; email?: string }

const secret = () => {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 32) throw new Error("JWT_SECRET must be set (32+ characters)");
  return new TextEncoder().encode(s);
};

export async function signToken(userId: string, role: Role, ttl = "8h") {
  return new SignJWT({ role }).setProtectedHeader({ alg: "HS256" }).setSubject(userId)
    .setIssuedAt().setExpirationTime(ttl).setIssuer("peoples-api").sign(secret());
}

export async function verifyToken(token: string): Promise<{ sub: string; role: Role }> {
  const { payload } = await jwtVerify(token, secret(), { issuer: "peoples-api" });
  const role = payload.role as Role;
  if (!payload.sub || !["member", "nurse", "admin"].includes(role)) throw new Error("bad claims");
  return { sub: payload.sub, role };
}

/** Resolves the caller; nurses must have an active staff record. */
export async function authenticate(req: FastifyRequest, pool: pg.Pool): Promise<Caller> {
  const header = req.headers.authorization ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) throw new ApiError(401, "unauthenticated", "Sign in first");
  let claims;
  try { claims = await verifyToken(token); } catch { throw new ApiError(401, "unauthenticated", "Your session has expired. Sign in again"); }
  const { rows } = await pool.query(
    `SELECT u.id, u.role, u.email, s.id AS staff_id, s.active
       FROM peoples.app_user u LEFT JOIN peoples.staff_member s ON s.user_id = u.id
      WHERE u.id = $1`, [claims.sub]);
  const u = rows[0];
  if (!u) throw new ApiError(401, "unauthenticated", "Account not found");
  const role = u.role as Role; // the database is the source of truth for the role
  if (role === "nurse" && !(u.staff_id && u.active)) throw new ApiError(403, "forbidden", "Your nurse access is not active");
  return { userId: u.id, role, staffId: u.staff_id ?? null, email: u.email };
}

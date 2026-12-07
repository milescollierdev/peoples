// One error shape for every endpoint: { error: { code, message, details? } }
import type { FastifyInstance } from "fastify";
import { ZodError } from "zod";

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) {
    super(message);
  }
}
export const notFound = (what = "Record") => new ApiError(404, "not_found", `${what} not found`);
export const forbidden = (msg = "You don't have access to this") => new ApiError(403, "forbidden", msg);
export const badRequest = (msg: string, details?: unknown) => new ApiError(400, "bad_request", msg, details);

// Postgres error codes -> HTTP
const PG: Record<string, [number, string, string]> = {
  "23505": [409, "conflict", "A record with these details already exists"],
  "23503": [422, "invalid_reference", "A linked record does not exist"],
  "23514": [422, "rule_violation", "A value breaks a database rule"],
  "23502": [422, "missing_value", "A required value is missing"],
  "22P02": [400, "invalid_value", "A value has the wrong format"],
};

export function registerErrorHandler(app: FastifyInstance) {
  app.setErrorHandler((err: any, req, reply) => {
    if (err instanceof ApiError) {
      return reply.status(err.status).send({ error: { code: err.code, message: err.message, details: err.details } });
    }
    if (err instanceof ZodError) {
      return reply.status(400).send({
        error: { code: "validation_failed", message: "Some fields are invalid",
                 details: err.issues.map((i) => ({ path: i.path.join("."), message: i.message })) },
      });
    }
    if (err?.code && PG[err.code]) {
      const [status, code, message] = PG[err.code];
      return reply.status(status).send({ error: { code, message, details: err.constraint ? { constraint: err.constraint } : undefined } });
    }
    if (err?.statusCode && err.statusCode < 500) {
      return reply.status(err.statusCode).send({ error: { code: "bad_request", message: err.message } });
    }
    req.log.error(err); // full detail stays in the server log only
    return reply.status(500).send({ error: { code: "server_error", message: "Something went wrong" } });
  });
}

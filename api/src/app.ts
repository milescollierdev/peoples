// Assembles the API: error handling, every resource's endpoints, the workflows and /openapi.json.
import Fastify from "fastify";
import type pg from "pg";
import { registerResource } from "./crud.js";
import { registerErrorHandler } from "./errors.js";
import { buildOpenApi } from "./openapi.js";
import { resources } from "./resources.js";
import { registerWorkflows } from "./workflows.js";

export function buildApp(pool: pg.Pool, opts: { logger?: boolean } = {}) {
  const app = Fastify({ logger: opts.logger ?? false, bodyLimit: 1_000_000, trustProxy: true });
  registerErrorHandler(app);
  for (const r of resources) registerResource(app, pool, r);
  registerWorkflows(app, pool);
  const doc = buildOpenApi();
  app.get("/openapi.json", async () => doc);
  return app;
}

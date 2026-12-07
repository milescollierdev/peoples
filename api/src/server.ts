// Starts the API. Needs DATABASE_URL and JWT_SECRET (see .env.example).
import { buildApp } from "./app.js";
import { createPool } from "./db.js";

const pool = createPool();
const app = buildApp(pool, { logger: true });
const port = Number(process.env.PORT ?? 3000);

app.listen({ port, host: process.env.HOST ?? "0.0.0.0" }).catch((err) => {
  app.log.error(err);
  process.exit(1);
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, async () => { await app.close(); await pool.end(); process.exit(0); });
}

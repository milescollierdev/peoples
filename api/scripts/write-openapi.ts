// Writes the API contract to openapi.json (commit it so reviewers can read the API without running it).
import { writeFileSync } from "node:fs";
import { buildOpenApi } from "../src/openapi.js";

writeFileSync(new URL("../openapi.json", import.meta.url), JSON.stringify(buildOpenApi(), null, 2) + "\n");
console.log("Wrote openapi.json");

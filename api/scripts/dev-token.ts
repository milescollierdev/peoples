// Prints a development sign-in token for a user, for trying the API with curl or Postman.
//   npm run token -- <user-uuid>
// The role is read from the database, so the token matches the account.
import { signToken, type Role } from "../src/auth.js";
import { createPool } from "../src/db.js";

const userId = process.argv[2];
if (!userId) { console.error("Usage: npm run token -- <user-uuid>"); process.exit(1); }
const pool = createPool();
const { rows } = await pool.query("SELECT role FROM peoples.app_user WHERE id = $1", [userId]);
await pool.end();
if (!rows[0]) { console.error("No user with that id"); process.exit(1); }
console.log(await signToken(userId, rows[0].role as Role));

// Change a user's role until the admin panel exists (M5):
//   cd web && node --env-file=../.env scripts/set-role.mjs <email> <USER|PANDIT|ADMIN>
import pg from "pg";

const [email, role] = process.argv.slice(2);
if (!email || !["USER", "PANDIT", "ADMIN"].includes(role))
  throw new Error("usage: set-role.mjs <email> <USER|PANDIT|ADMIN>");

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const { rowCount } = await client.query(`UPDATE users SET role = $2 WHERE lower(email) = lower($1)`, [email, role]);
await client.end();
console.log(rowCount ? `${email} is now ${role}` : `no user with email ${email}`);
process.exit(rowCount ? 0 : 1);

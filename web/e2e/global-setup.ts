import { Client } from "pg";

// e2e runs against the local dev database: start each run with clean auth limits and
// without accounts left over from earlier runs (only the synthetic e2e-*@jyotrix.test users).
export default async function globalSetup() {
  try {
    process.loadEnvFile("../.env");
  } catch {}
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  const e2eUsers = `SELECT id FROM users WHERE email LIKE 'e2e-%@jyotrix.test'`;
  await client.query("BEGIN");
  await client.query("DELETE FROM rate_limits");
  await client.query(`DELETE FROM match_results WHERE "ownerUserId" IN (${e2eUsers})`);
  await client.query(
    `DELETE FROM charts WHERE "birthRecordId" IN (SELECT id FROM birth_records WHERE "ownerUserId" IN (${e2eUsers}))`,
  );
  await client.query(`DELETE FROM birth_records WHERE "ownerUserId" IN (${e2eUsers})`);
  await client.query(`DELETE FROM clients WHERE "panditId" IN (${e2eUsers})`); // client_notes cascade
  await client.query(
    `DELETE FROM stored_files WHERE key IN (SELECT 'logos/' || "logoKey" FROM pandit_profiles WHERE "userId" IN (${e2eUsers}))`,
  );
  await client.query(`DELETE FROM users WHERE email LIKE 'e2e-%@jyotrix.test'`); // sessions/accounts cascade
  await client.query("COMMIT");
  await client.end();
}

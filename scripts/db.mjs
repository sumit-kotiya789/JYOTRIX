// Local PostgreSQL cluster without Docker: node --env-file=.env scripts/db.mjs start|stop|status
// Data dir from PGDATA_DIR, port from DATABASE_URL, binaries from PG_BIN.
import { spawnSync } from "node:child_process";
import path from "node:path";

const { PGDATA_DIR, PG_BIN, DATABASE_URL } = process.env;
if (!PGDATA_DIR || !PG_BIN || !DATABASE_URL) throw new Error("Set PGDATA_DIR, PG_BIN and DATABASE_URL in .env");

const cmd = process.argv[2];
if (!["start", "stop", "status"].includes(cmd)) throw new Error("usage: db.mjs start|stop|status");

const port = new URL(DATABASE_URL).port || "5432";
const args =
  cmd === "start" ? ["-D", PGDATA_DIR, "-o", `-p ${port}`, "-l", path.join(PGDATA_DIR, "log.txt"), "-w", "start"] : ["-D", PGDATA_DIR, cmd];

// stdio "ignore" so the detached postgres child doesn't keep this process's pipes open.
const r = spawnSync(path.join(PG_BIN, "pg_ctl"), args, { stdio: cmd === "start" ? "ignore" : "inherit" });
if (cmd === "start") console.log(r.status === 0 ? `postgres started on :${port}` : `pg_ctl start failed (${r.status}), see ${PGDATA_DIR}/log.txt`);
process.exit(r.status ?? 1);

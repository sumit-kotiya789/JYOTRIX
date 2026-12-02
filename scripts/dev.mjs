// Runs engine (FastAPI, :8000), web (Next.js, :3000) and Mailpit (SMTP :1025, UI :8025) together.
// Ctrl+C stops all. Start PostgreSQL first: npm run db:start
import { spawn } from "node:child_process";

const procs = [
  ["engine", "uv", ["run", "uvicorn", "app.main:app", "--reload", "--port", "8000"], "engine"],
  ["web", "npm", ["run", "dev"], "web"],
  ["mail", '".tools/mailpit/mailpit.exe"',["--smtp", "127.0.0.1:1025", "--listen", "127.0.0.1:8025"], "."],
].map(([name, cmd, args, cwd]) => {
  const p = spawn(cmd, args, { cwd, shell: true });
  for (const s of [p.stdout, p.stderr]) s.on("data", (d) => process.stdout.write(`[${name}] ${d}`));
  p.on("exit", (code) => {
    console.log(`[${name}] exited (${code})`);
    procs.forEach((q) => q.kill());
    process.exit(code ?? 0);
  });
  return p;
});

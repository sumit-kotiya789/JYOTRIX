// Runs engine (FastAPI, :8000) and web (Next.js, :3000) together. Ctrl+C stops both.
// PostgreSQL runs as a Windows service; start Mailpit separately once email lands (M2).
import { spawn } from "node:child_process";

const procs = [
  ["engine", "uv", ["run", "uvicorn", "app.main:app", "--reload", "--port", "8000"], "engine"],
  ["web", "npm", ["run", "dev"], "web"],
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

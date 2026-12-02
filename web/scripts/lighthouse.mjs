// Lighthouse (mobile, simulated throttling) on public pages; spec A35 targets perf >= 90, a11y >= 95.
// Run against a production server: npm run build && npm run start, then npm run lighthouse.
// Each page: one warm-up run (server caches, JIT), then the median of RUNS runs, as Lighthouse
// recommends for its run-to-run variance. LH_DETAILS=1 also lists the costliest scripts.
import * as chromeLauncher from "chrome-launcher";
import lighthouse from "lighthouse";
import { chromium } from "playwright-core";

const BASE = process.env.LH_BASE_URL ?? "http://localhost:3000";
const RUNS = Number(process.env.LH_RUNS ?? 3);
const PAGES = ["/en", "/hi", "/en/login", "/en/signup", "/en/panchang?place=1261481&date=2026-12-02"];
const CATEGORIES = ["performance", "accessibility", "best-practices", "seo"];

const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

const chrome = await chromeLauncher.launch({
  chromePath: chromium.executablePath(),
  chromeFlags: ["--headless=new", "--no-first-run"],
});
const run = (path) =>
  lighthouse(`${BASE}${path}`, { port: chrome.port, logLevel: "error", onlyCategories: CATEGORIES }).then((r) => r.lhr);

const rows = [];
let benchmark = 0;
try {
  for (const path of PAGES) {
    await run(path); // warm-up
    const runs = [];
    for (let i = 0; i < RUNS; i++) runs.push(await run(path));
    benchmark = runs[0].environment.benchmarkIndex;
    const score = (k) => median(runs.map((l) => Math.round((l.categories[k].score ?? 0) * 100)));
    const ms = (id) => `${median(runs.map((l) => Math.round(l.audits[id].numericValue)))} ms`;
    rows.push({
      page: path,
      performance: score("performance"),
      accessibility: score("accessibility"),
      "best-practices": score("best-practices"),
      seo: score("seo"),
      FCP: ms("first-contentful-paint"),
      LCP: ms("largest-contentful-paint"),
      TBT: ms("total-blocking-time"),
      CLS: median(runs.map((l) => l.audits["cumulative-layout-shift"].numericValue)).toFixed(3),
    });
    if (process.env.LH_DETAILS) {
      const items = (id) => runs.at(-1).audits[id]?.details?.items ?? [];
      console.log(`\n${path}`);
      for (const i of items("bootup-time").slice(0, 5))
        console.log(`  script ${Math.round(i.scripting)} ms  ${String(i.url).slice(-70)}`);
      for (const i of items("unused-javascript").slice(0, 3))
        console.log(`  unused ${Math.round(i.wastedBytes / 1024)} KiB  ${String(i.url).slice(-70)}`);
    }
  }
} finally {
  await chrome.kill();
}
console.table(rows);
console.log(`Host CPU benchmarkIndex ${benchmark} (Lighthouse's 4x CPU slowdown is relative to this machine).`);
const failed = rows.filter((r) => r.performance < 90 || r.accessibility < 95);
if (failed.length) console.error(`Below target: ${failed.map((r) => r.page).join(", ")}`);
process.exit(failed.length ? 1 : 0);

import { expect, type Page } from "@playwright/test";
import { Client } from "pg";

const MAILPIT = "http://localhost:8025/api/v1";
export const PASSWORD = "correct-horse-battery";

export const uniqueEmail = (tag: string) =>
  `e2e-${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@jyotrix.test`;

/** Latest link in the newest email sent to `to` that matches `pattern`. */
export async function mailLink(to: string, pattern: RegExp): Promise<string> {
  for (let i = 0; i < 40; i++) {
    const res = await fetch(`${MAILPIT}/search?query=${encodeURIComponent(`to:"${to}"`)}`);
    const { messages } = (await res.json()) as { messages: { ID: string }[] };
    if (messages.length) {
      const msg = (await (await fetch(`${MAILPIT}/message/${messages[0].ID}`)).json()) as { Text: string };
      const m = msg.Text.match(pattern);
      if (m) return m[0];
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`no email for ${to}`);
}

/** Auth forms set data-ready once hydrated. */
export const authReady = (page: Page) => page.locator('form[data-ready="true"]').waitFor({ timeout: 15_000 });

/** Run SQL against the local dev database (e2e only). */
export async function sql(text: string, values: unknown[] = []) {
  try {
    process.loadEnvFile("../.env");
  } catch {}
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    return (await client.query(text, values)).rows;
  } finally {
    await client.end();
  }
}

/** Pandit accounts are created by an admin (M5); tests promote a fresh user directly. */
export const makePandit = (email: string) => sql(`UPDATE users SET role = 'PANDIT' WHERE email = $1`, [email]);

export async function signUpAndVerify(page: Page, locale = "en", tag = "user") {
  // The suite signs up more users than the per-IP limit (10/h) allows; clear only that counter.
  await sql(`DELETE FROM rate_limits WHERE key LIKE '%|/sign-up/email'`);
  const email = uniqueEmail(tag);
  await page.goto(`/${locale}/signup`);
  await authReady(page);
  await page.locator('input[name="name"]').fill("E2E Tester");
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(PASSWORD);
  await page.locator("form button").click();
  await expect(page.getByRole("status")).toContainText(email);
  const link = await mailLink(email, /http:\/\/localhost:3000\/api\/auth\/verify-email\S+/);
  await page.goto(link);
  await expect(page).toHaveURL(new RegExp(`/${locale}/kundali$`));
  return email;
}

export async function pickPlace(page: Page, query: string, option: RegExp) {
  await page.locator("form:visible").getByRole("combobox").fill(query);
  await page.getByRole("option", { name: option }).first().click();
}

/** The form focuses its first field from an effect, i.e. once hydrated; filling earlier is lost. */
// Cache Components keep earlier routes mounted but hidden (<Activity>), so scope to the visible form.
export const visibleForm = (page: Page) => page.locator("form:visible");
export const formReady = (page: Page) =>
  expect(visibleForm(page).locator('input[name="name"]')).toBeFocused({ timeout: 15_000 });

export const alertText = (page: Page) => page.locator('p[role="alert"]');

export async function createKundali(
  page: Page,
  opts: {
    name: string;
    date: string;
    time?: string;
    accuracy?: "EXACT" | "APPROX" | "UNKNOWN";
    place?: RegExp;
    expectUrl?: RegExp;
  },
) {
  await formReady(page);
  const form = visibleForm(page);
  await form.locator('input[name="name"]').fill(opts.name);
  await form.locator('input[name="date"]').fill(opts.date);
  if (opts.accuracy) await form.locator(`input[name="timeAccuracy"][value="${opts.accuracy}"]`).check();
  if (opts.time) await form.locator('input[name="time"]').fill(opts.time);
  await pickPlace(page, "Varanasi", opts.place ?? /^Varanasi, Uttar Pradesh/);
  await form.locator("button:not([type=button])").last().click();
  await expect(page).toHaveURL(opts.expectUrl ?? /\/kundali\/[a-z0-9]+$/, { timeout: 20_000 });
}

/** Elements by test id, ignoring copies kept hidden by <Activity>. */
export const visibleTestId = (page: Page, id: string) => page.locator(`[data-testid="${id}"]:visible`);

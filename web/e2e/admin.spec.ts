import { expect, type Page, test } from "@playwright/test";
import { authReady, mailLink, PASSWORD, signUpAndVerify, sql, uniqueEmail } from "./helpers";

const userRow = (page: Page, email: string) => page.locator(`[data-email="${email}"]:visible`);

async function signIn(page: Page, email: string, password: string) {
  // per-IP sign-in limit (10 / 15 min) is shared by the whole suite; per-email limits stay
  await sql(`DELETE FROM rate_limits WHERE key LIKE '%|/sign-in/email'`);
  await page.goto("/en/login");
  await authReady(page);
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("admin: stats, invite a Pandit, disable and enable", async ({ page, browser }) => {
  const adminEmail = await signUpAndVerify(page, "en", "admin");
  await page.goto("/en/admin");
  await expect(page.getByText("This page could not be found")).toBeVisible();

  await sql(`UPDATE users SET role = 'ADMIN' WHERE email = $1`, [adminEmail]);
  await page.goto("/en/admin");
  await expect(page.locator('[data-stat="users"] dd')).toHaveText(/^\d+$/);
  await expect(page.locator('[data-stat="pandits"]')).toBeVisible();

  // invite a new Pandit
  await page.goto("/en/admin/users");
  const panditEmail = uniqueEmail("invited");
  const invite = page.getByTestId("invite-form");
  await invite.getByLabel("Name").fill("Invited Pandit");
  await invite.getByLabel("Email", { exact: true }).fill(panditEmail);
  await invite.getByRole("button", { name: "Add Pandit" }).click();
  await expect(page.getByRole("status")).toHaveText("Pandit account created and invitation sent.");
  await expect(userRow(page, panditEmail).locator("[data-status]")).toHaveText("Invited");

  // the Pandit sets a password from the invitation and can use the Pro panel
  const link = await mailLink(panditEmail, /http:\/\/localhost:3000\/api\/auth\/reset-password\S+/);
  const pandit = await (await browser.newContext({ baseURL: "http://localhost:3000" })).newPage();
  await pandit.goto(link);
  await authReady(pandit);
  await pandit.locator('input[name="password"]').fill(PASSWORD);
  await pandit.getByRole("button", { name: "Set new password" }).click();
  await expect(pandit).toHaveURL(/\/en\/login\?reset=1$/);
  await signIn(pandit, panditEmail, PASSWORD);
  await expect(pandit).not.toHaveURL(/login/);
  await pandit.goto("/en/pro/clients");
  await expect(pandit.getByRole("heading", { name: "Clients" })).toBeVisible();

  // first sign-in clears "Invited"
  await page.goto(`/en/admin/users?q=${encodeURIComponent(panditEmail)}`);
  await expect(userRow(page, panditEmail).locator("[data-status]")).toHaveText("Active");

  // disable: signed out everywhere, sign-in refused
  await userRow(page, panditEmail)
    .getByRole("button", { name: /^Disable/ })
    .click();
  await expect(page.getByRole("status")).toHaveText("Account disabled and signed out everywhere.");
  await page.goto(`/en/admin/users?q=${encodeURIComponent(panditEmail)}`);
  await expect(userRow(page, panditEmail).locator("[data-status]")).toHaveText("Disabled");
  await pandit.goto("/en/pro/clients");
  await expect(pandit).toHaveURL(/\/en\/login/);
  await signIn(pandit, panditEmail, PASSWORD);
  await expect(pandit.locator('p[role="alert"]')).toContainText("This account is disabled");

  // enable: sign-in works again
  await userRow(page, panditEmail)
    .getByRole("button", { name: /^Enable/ })
    .click();
  await expect(page.getByRole("status")).toHaveText("Account enabled.");
  await signIn(pandit, panditEmail, PASSWORD);
  await expect(pandit).not.toHaveURL(/login/);

  // promoting an existing account
  await page.goto("/en/admin/users");
  const promote = page.getByTestId("invite-form");
  await promote.getByLabel("Name").fill("Admin");
  await promote.getByLabel("Email", { exact: true }).fill(adminEmail);
  await promote.getByRole("button", { name: "Add Pandit" }).click();
  await expect(page.getByRole("status")).toHaveText("This account is an administrator; nothing changed.");
  await pandit.context().close();
});

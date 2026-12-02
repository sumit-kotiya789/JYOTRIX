import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { createKundali, signUpAndVerify, sql, visibleTestId } from "./helpers";

// Accessibility gate (spec A35): WCAG 2.1 A/AA rules on every main page, both viewports.
async function audit(page: Page, label: string) {
  await page.waitForLoadState("networkidle");
  // After a server-action redirect Next streams <title> back in a moment later.
  await page.waitForFunction(() => document.title !== "");
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  const report = violations.map(
    (v) =>
      `${v.id} (${v.impact}): ${v.help} → ${v.nodes
        .slice(0, 3)
        .map((n) => n.target.join(" "))
        .join(" | ")}`,
  );
  expect.soft(report, label).toEqual([]); // soft: one run reports every page
}

test("accessibility: public pages", async ({ page }) => {
  for (const url of [
    "/en",
    "/hi",
    "/en/login",
    "/en/signup",
    "/en/forgot-password",
    "/en/panchang?place=1261481&date=2026-12-02",
    "/hi/panchang?place=1261481&date=2026-12-02",
  ]) {
    await page.goto(url);
    await audit(page, url);
  }
});

test("accessibility: signed-in pages for users, Pandits and admins", async ({ page }) => {
  test.setTimeout(180_000); // ~25 full audits
  const email = await signUpAndVerify(page, "en", "a11y");
  await audit(page, "new kundali form");
  await createKundali(page, { name: "Asha", date: "1990-05-17", time: "06:30:00" });
  await audit(page, "kundali view");
  const kundaliUrl = page.url();
  // every theme and mode (cookies read by the inline theme script)
  for (const theme of ["terracotta", "navy", "sage", "plum"])
    for (const mode of ["dark", "light"]) {
      await page.context().addCookies([
        { name: "jx-theme", value: theme, url: "http://localhost:3000" },
        { name: "jx-mode", value: mode, url: "http://localhost:3000" },
      ]);
      await page.goto(kundaliUrl);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await audit(page, `kundali view ${theme}/${mode}`);
    }
  await page.context().clearCookies({ name: "jx-theme" });
  await page.context().clearCookies({ name: "jx-mode" });
  for (const url of [`${kundaliUrl}/history`, "/en/kundali/saved", "/en/kundali/matching"]) {
    await page.goto(url);
    await audit(page, url);
  }
  await page.goto(kundaliUrl.replace(/\/kundali\/([a-z0-9]+)$/, "/kundali/$1/edit"));
  await audit(page, "edit kundali");

  // admins also have the Pro panel
  await sql(`UPDATE users SET role = 'ADMIN' WHERE email = $1`, [email]);
  await page.goto("/en/pro/clients");
  await audit(page, "pro clients (empty)");
  const form = visibleTestId(page, "new-client");
  await form.getByLabel("Name").fill("Meera Sharma");
  await form.getByRole("button", { name: "Add client" }).click();
  await expect(page).toHaveURL(/\/pro\/clients\/[a-z0-9]+$/);
  await visibleTestId(page, "client-notes").getByLabel("Note").fill("First consultation.");
  await visibleTestId(page, "client-notes").getByRole("button", { name: "Add note" }).click();
  await expect(visibleTestId(page, "client-notes").locator("[data-note]")).toHaveCount(1);
  await audit(page, "client page");
  await visibleTestId(page, "client-records").getByRole("link", { name: "New Kundali" }).click();
  await audit(page, "client new kundali");
  await createKundali(page, {
    name: "Meera Sharma",
    date: "1988-02-14",
    time: "07:15:00",
    expectUrl: /\/pro\/charts\/[a-z0-9]+$/,
  });
  await audit(page, "workspace");
  const chartId = page.url().split("/").pop();
  for (const url of [
    `/en/print/chart/${chartId}`,
    "/en/pro/clients",
    "/en/pro/profile",
    "/en/admin",
    "/en/admin/users",
    "/hi/admin/users",
  ]) {
    await page.goto(url);
    await audit(page, url);
  }
});

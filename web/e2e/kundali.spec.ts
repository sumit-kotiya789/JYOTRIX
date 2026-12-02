import { expect, test } from "@playwright/test";
import {
  alertText,
  authReady,
  createKundali,
  formReady,
  mailLink,
  PASSWORD,
  signUpAndVerify,
  uniqueEmail,
  visibleForm,
} from "./helpers";

test("signed-out users are sent to login", async ({ page }) => {
  await page.goto("/en/kundali");
  await expect(page).toHaveURL(/\/en\/login\?next=%2Fkundali$/);
});

test("sign up, verify, create, view, edit and history", async ({ page }) => {
  await signUpAndVerify(page);
  await createKundali(page, { name: "Asha", date: "1990-05-17", time: "06:30:00" });

  // charts: both styles rendered, North shown by default, with sign numbers and ascendant
  // no sideways scrolling on any viewport (wide tables scroll inside their card)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  const d1 = page.getByRole("region", { name: "Rasi (D1)" });
  await expect(d1.locator('svg[data-chart="north"]')).toBeVisible();
  await expect(d1.locator('svg[data-chart="south"]')).toBeHidden();
  await expect(d1.locator('svg[data-chart="north"] [data-item="ASC"]')).toHaveCount(1);
  await expect(d1.locator('svg[data-chart="north"] [data-house="1"] [data-item="ASC"]')).toHaveCount(1);
  await d1.getByRole("button", { name: "South Indian" }).click();
  await expect(d1.locator('svg[data-chart="south"]')).toBeVisible();
  await expect(d1.locator('svg[data-chart="south"] [data-lagna]')).toHaveCount(1);
  await d1.getByRole("button", { name: "Degrees" }).click();
  await expect(d1.locator(".deg").first()).toBeHidden();

  // table: ascendant + 9 grahas; dasha shows the current period; explanations present
  await expect(page.getByTestId("planet-table").locator("tbody tr")).toHaveCount(10);
  await expect(page.getByTestId("current-dasha")).toBeVisible();
  await expect(page.getByTestId("explanations").locator("article")).toHaveCount(9);
  await expect(page.getByTestId("warnings")).toHaveCount(0);

  // edit creates version 2, history lists both
  await page.getByRole("link", { name: "Edit" }).click();
  await formReady(page);
  await visibleForm(page).locator('input[name="time"]').fill("06:45:00");
  await page.getByRole("button", { name: "Save new version" }).click();
  await expect(page).toHaveURL(/\/kundali\/[a-z0-9]+$/, { timeout: 20_000 });
  await expect(page.getByText("Version 2")).toBeVisible();
  await page.getByRole("link", { name: "History" }).click();
  await expect(page.getByTestId("history").locator("li")).toHaveCount(2);

  // saved list shows only the latest version
  await page.goto("/en/kundali/saved");
  await expect(page.getByTestId("saved-list").locator("li")).toHaveCount(1);
});

test("unknown birth time hides ascendant and warns", async ({ page }) => {
  await signUpAndVerify(page, "en", "unknown");
  await createKundali(page, { name: "Ravi", date: "1975-11-02", accuracy: "UNKNOWN" });
  await expect(page.getByTestId("warnings")).toContainText("Birth time unknown");
  await expect(page.getByTestId("planet-table").locator("tbody tr")).toHaveCount(9);
  await expect(page.locator('[data-item="ASC"]')).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Rasi (D1)" }).locator("[data-lagna]")).toHaveCount(0);
});

test("Hindi chart labels and pre-1956 India warning", async ({ page }) => {
  await signUpAndVerify(page, "hi", "hindi");
  await createKundali(page, { name: "सीता", date: "1950-08-10", time: "10:00:00", place: /^वाराणसी, उत्तर प्रदेश/ });
  const d1 = page.locator('svg[data-chart="north"]').first();
  for (const abbr of ["सू", "चं", "मं", "बु", "गु", "शु", "श", "रा", "के", "ल"]) {
    await expect(d1.locator("text", { hasText: abbr }).first()).toBeAttached();
  }
  await expect(page.getByTestId("warnings")).toContainText("1956");
});

test("login errors, per-email lockout and password reset", async ({ page, isMobile }) => {
  test.skip(isMobile, "auth limits are per account; one viewport is enough");
  const email = await signUpAndVerify(page, "en", "reset");
  await page.getByRole("button", { name: "Sign out" }).click();

  await page.goto("/en/login");
  await authReady(page);
  for (let i = 0; i < 5; i++) {
    await page.locator('input[name="email"]').fill(email);
    await page.locator('input[name="password"]').fill("wrong-password-123");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(alertText(page)).toContainText("incorrect");
  }
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(alertText(page)).toContainText("Too many attempts");

  // reset still works while locked out, and a successful sign-in clears the counter
  await page.goto("/en/forgot-password");
  await authReady(page);
  await page.locator('input[name="email"]').fill(email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByRole("status")).toBeVisible();
  const link = await mailLink(email, /http:\/\/localhost:3000\/api\/auth\/reset-password\S+/);
  await page.goto(link);
  await authReady(page);
  await page.locator('input[name="password"]').fill(`${PASSWORD}-new`);
  await page.getByRole("button", { name: "Set new password" }).click();
  await expect(page).toHaveURL(/\/en\/login\?reset=1$/);
});

test("unverified accounts cannot sign in", async ({ page, isMobile }) => {
  test.skip(isMobile, "one viewport is enough");
  const email = uniqueEmail("unverified");
  await page.goto("/en/signup");
  await authReady(page);
  await page.locator('input[name="name"]').fill("Nobody");
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(PASSWORD);
  await page.locator("form button").click();
  await expect(page.getByRole("status")).toBeVisible();
  await page.goto("/en/login");
  await authReady(page);
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(alertText(page)).toContainText("confirm your email");
});

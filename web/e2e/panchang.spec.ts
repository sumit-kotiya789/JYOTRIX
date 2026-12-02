import { expect, test } from "@playwright/test";
import { pickPlace, visibleTestId } from "./helpers";

const DELHI = 1261481;
const LONGYEARBYEN = 2729907;

test("Panchang for a place and date, without signing in", async ({ page }) => {
  await page.goto(`/en/panchang?place=${DELHI}&date=2026-12-02`);
  await expect(page.getByRole("heading", { name: /Wednesday/ })).toBeVisible();
  for (const key of ["tithi", "nakshatra", "yoga", "karana"]) {
    await expect(visibleTestId(page, `panchang-${key}`).locator("dd").first()).toContainText("until");
  }
  await expect(visibleTestId(page, "panchang-tithi")).toContainText(/Shukla|Krishna/);
  await expect(visibleTestId(page, "panchang-sun-moon").locator("dd").first()).toHaveText(/\d{1,2}:\d{2}/);
  await expect(visibleTestId(page, "panchang-periods").locator("dt")).toHaveText([
    "Rahu Kaal",
    "Yamaganda",
    "Gulika Kaal",
    "Abhijit Muhurta",
  ]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  // next day, then another place through the form
  await page.getByRole("link", { name: /Next day/ }).click();
  await expect(page).toHaveURL(/date=2026-12-03/);
  await expect(page.getByRole("heading", { name: /Thursday/ })).toBeVisible();
  await pickPlace(page, "Varanasi", /^Varanasi, Uttar Pradesh/);
  await page.getByRole("button", { name: "Show" }).click();
  await expect(page).toHaveURL(/place=1253405&date=2026-12-03/);
  await expect(page.getByText(/^Varanasi, Uttar Pradesh/)).toBeVisible();
});

test("Panchang in Hindi", async ({ page }) => {
  await page.goto(`/hi/panchang?place=${DELHI}&date=2026-12-02`);
  await expect(page.getByRole("heading", { name: /बुधवार/ })).toBeVisible();
  await expect(visibleTestId(page, "panchang-sun-moon")).toContainText("सूर्योदय");
  await expect(visibleTestId(page, "panchang-periods")).toContainText("राहु काल");
});

test("polar night: no Panchang day", async ({ page }) => {
  await page.goto(`/en/panchang?place=${LONGYEARBYEN}&date=2026-12-21`);
  await expect(page.locator('p[role="alert"]')).toContainText("does not rise");
});

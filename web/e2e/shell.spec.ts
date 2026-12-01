import { expect, test } from "@playwright/test";

test("home shows wordmark and module grid", async ({ page }) => {
  await page.goto("/en");
  await expect(page.locator("main").getByText("JYOTRIX", { exact: true })).toBeVisible();
  await expect(page.locator("li[data-module]")).toHaveCount(8);
  // v1 for anonymous users: Kundali + Panchang active, Pro by invitation, rest coming soon
  await expect(page.locator('li[data-active="true"]')).toHaveCount(2);
  await expect(page.getByText("Coming soon")).toHaveCount(5);
  await expect(page.getByText("For astrologers — by invitation")).toBeVisible();
});

test("root redirects to a locale", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/(en|hi)$/);
});

test("language toggle switches to Hindi", async ({ page }) => {
  await page.goto("/en");
  await page.getByRole("link", { name: "हिन्दी में देखें" }).first().click();
  await expect(page).toHaveURL(/\/hi$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "hi");
  await expect(page.getByText("ज्योत्रिक्स कुंडली")).toBeVisible();
});

test("one navigation layout per viewport", async ({ page, isMobile }) => {
  await page.goto("/en");
  const visibleNavs = page.locator('nav[aria-label="Main"]:visible');
  await expect(visibleNavs).toHaveCount(1);
  await visibleNavs.getByRole("link", { name: "Panchang" }).click();
  await expect(page).toHaveURL(/\/en\/panchang$/);
  await expect(visibleNavs.getByRole("link", { name: "Panchang" })).toHaveAttribute("aria-current", "page");
  if (isMobile) await expect(page.locator("aside:visible")).toHaveCount(0);
  else await expect(page.locator("aside:visible")).toHaveCount(1);
});

test("theme and mode persist across reload", async ({ page }) => {
  await page.goto("/en");
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Midnight Navy" }).click();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Switch light / dark mode" }).click();
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-theme", "navy");
  await expect(html).toHaveAttribute("data-mode", "light");
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "navy");
  await expect(html).toHaveAttribute("data-mode", "light");
});

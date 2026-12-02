import { expect, type Page, test } from "@playwright/test";
import { createKundali, signUpAndVerify, visibleTestId } from "./helpers";

const optionValue = (page: Page, role: "groom" | "bride", name: string) =>
  page.locator(`select[name="${role}"]:visible option`, { hasText: name }).getAttribute("value");

async function runMatch(page: Page, system: "Ashtakoota" | "Dashakoota") {
  await page.goto("/en/kundali/matching");
  const form = visibleTestId(page, "match-form");
  await form.locator('select[name="groom"]').selectOption((await optionValue(page, "groom", "Ravi"))!);
  await form.locator('select[name="bride"]').selectOption((await optionValue(page, "bride", "Sita"))!);
  await form.getByLabel(new RegExp(`^${system}`)).check();
  await form.getByRole("button", { name: "Match" }).click();
  await expect(page).toHaveURL(/\/kundali\/matching\/[a-z0-9]+$/, { timeout: 20_000 });
}

test("matching: new Kundali from Matching, both systems, settings, Manglik", async ({ page }) => {
  await signUpAndVerify(page, "en", "match");
  await createKundali(page, { name: "Ravi", date: "1990-05-10", time: "09:30:00" });

  // one Kundali is not enough to match
  await page.goto("/en/kundali/matching");
  await expect(page.getByText("Save at least two Kundalis")).toBeVisible();
  await expect(visibleTestId(page, "match-form").getByRole("button", { name: "Match" })).toBeDisabled();

  // add the bride from the Matching page: it returns there with her preselected
  await visibleTestId(page, "match-form").getByRole("link", { name: "+ New Kundali" }).nth(1).click();
  await createKundali(page, {
    name: "Sita",
    date: "1992-08-20",
    time: "16:00:00",
    expectUrl: /\/kundali\/matching\?bride=[a-z0-9]+$/,
  });
  const brideId = new URL(page.url()).searchParams.get("bride");
  await expect(page.locator('select[name="bride"]:visible')).toHaveValue(brideId!);

  // Ashtakoota: 8 kootas, raw and adjusted totals out of 36, draft label, Manglik, cancellations
  await runMatch(page, "Ashtakoota");
  await expect(visibleTestId(page, "draft-note")).toBeVisible();
  await expect(visibleTestId(page, "ashtakoota").locator("tbody tr")).toHaveCount(8);
  await expect(visibleTestId(page, "adjusted-total")).toContainText("/ 36");
  await expect(visibleTestId(page, "raw-total")).toContainText("/ 36");
  await expect(visibleTestId(page, "manglik-outcome")).not.toBeEmpty();
  await expect(visibleTestId(page, "manglik-groom")).toBeVisible();
  await expect(visibleTestId(page, "cancellations").locator("li")).toHaveCount(6);

  // Dashakoota: 10 porutham, only the Manglik cancellation applies
  await runMatch(page, "Dashakoota");
  await expect(visibleTestId(page, "dashakoota").locator("tbody tr")).toHaveCount(10);
  await expect(visibleTestId(page, "porutham-total")).toContainText("of 10");
  await expect(visibleTestId(page, "cancellations").locator("li")).toHaveCount(1);

  // settings: narrow house set, mutual Manglik cancellation off
  await page.goto("/en/kundali/matching");
  await page.locator("summary:visible", { hasText: "Matching settings" }).click();
  const settings = visibleTestId(page, "settings-form");
  await settings.getByLabel("1, 4, 7, 8, 12").check();
  await settings.locator('input[name="cancel.MANGLIK_BOTH"]').uncheck();
  await settings.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByRole("status")).toHaveText("Settings saved.");
  await expect(visibleTestId(page, "settings-form").getByLabel("1, 4, 7, 8, 12")).toBeChecked();
  await expect(visibleTestId(page, "settings-form").locator('input[name="cancel.MANGLIK_BOTH"]')).not.toBeChecked();
  await expect(visibleTestId(page, "match-list").locator("li")).toHaveCount(2);

  // a new match uses the settings; the Kundali view shows the chosen house set
  await runMatch(page, "Ashtakoota");
  await expect(
    visibleTestId(page, "cancellations").locator('[data-cancellation="MANGLIK_BOTH"] [data-status]'),
  ).toHaveAttribute("data-status", "off");
  await page.goto(`/en/kundali/${brideId}`);
  await expect(visibleTestId(page, "manglik")).toContainText("Houses 1, 4, 7, 8, 12");
});

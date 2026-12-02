import { expect, test } from "@playwright/test";
import { createKundali, makePandit, signUpAndVerify, visibleTestId } from "./helpers";

const MALICIOUS_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10" onload="alert(1)">
<script>alert(2)</script><circle cx="5" cy="5" r="4" fill="#a33"/></svg>`;

test("Pandit: client, notes, workspace, config snapshots, logo, PDF and print", async ({ page }) => {
  const email = await signUpAndVerify(page, "en", "pandit");

  // ordinary users have no Pro panel
  await page.goto("/en/pro/clients");
  await expect(page.getByText("This page could not be found")).toBeVisible();

  await makePandit(email);
  await page.goto("/en/pro/clients");
  await expect(page.getByRole("heading", { name: "Clients" })).toBeVisible();

  // client + private note
  const newClient = visibleTestId(page, "new-client");
  await newClient.getByLabel("Name").fill("Meera Sharma");
  await newClient.getByLabel("Phone").fill("+91 98765 43210");
  await newClient.getByLabel("Email").fill("meera@example.test");
  await newClient.getByRole("button", { name: "Add client" }).click();
  await expect(page).toHaveURL(/\/pro\/clients\/[a-z0-9]+$/);
  const clientUrl = page.url();
  const clientNotes = visibleTestId(page, "client-notes");
  await clientNotes.getByLabel("Note").fill("Prefers reports in Hindi.");
  await clientNotes.getByRole("button", { name: "Add note" }).click();
  await expect(visibleTestId(page, "client-notes").locator("[data-note]")).toHaveText([/Prefers reports in Hindi/]);

  // birth record for the client opens the workspace
  await visibleTestId(page, "client-records").getByRole("link", { name: "New Kundali" }).click();
  await createKundali(page, {
    name: "Meera Sharma",
    date: "1988-02-14",
    time: "07:15:00",
    expectUrl: /\/pro\/charts\/[a-z0-9]+$/,
  });
  const firstChart = page.url();
  await expect(visibleTestId(page, "tech-grahas").locator("tbody tr")).toHaveCount(10);
  await expect(visibleTestId(page, "tech-cusps").locator("tbody tr")).toHaveCount(12);
  await expect(visibleTestId(page, "dasha")).toBeVisible();
  const chartNotes = visibleTestId(page, "chart-notes");
  await chartNotes.getByLabel("Note").fill("Discussed Saturn period.");
  await chartNotes.getByRole("button", { name: "Add note" }).click();
  await expect(visibleTestId(page, "chart-notes").locator("[data-note]")).toHaveText([/Discussed Saturn period/]);

  // config switch: KP stores a new snapshot; switching back reuses the first one
  const switcher = visibleTestId(page, "config-switcher");
  await switcher.getByLabel("KP", { exact: true }).check();
  await switcher.getByRole("button", { name: "Calculate" }).click();
  await expect(page).not.toHaveURL(firstChart);
  await expect(visibleTestId(page, "tech-config")).toContainText("Ayanamsha KP");
  await expect(visibleTestId(page, "tech-config")).toContainText("PLACIDUS");
  await expect(visibleTestId(page, "snapshots").locator("li")).toHaveCount(2);
  await visibleTestId(page, "config-switcher").getByLabel("Parashari").check();
  await visibleTestId(page, "config-switcher").getByRole("button", { name: "Calculate" }).click();
  await expect(page).toHaveURL(firstChart);
  const chartId = firstChart.split("/").pop()!;

  // profile with an SVG logo: scripts are stripped and the file is served with a CSP
  await page.goto("/en/pro/profile");
  const profile = visibleTestId(page, "profile-form");
  await profile.getByLabel("Name on reports").fill("Pandit Ravi Shastri");
  await profile.getByLabel("Upload logo").setInputFiles({
    name: "logo.svg",
    mimeType: "image/svg+xml",
    buffer: Buffer.from(MALICIOUS_SVG),
  });
  await profile.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("status")).toHaveText("Saved.");
  const logoSrc = await visibleTestId(page, "logo-preview").getAttribute("src");
  const logo = await page.request.get(logoSrc!);
  expect(logo.headers()["content-type"]).toBe("image/svg+xml");
  expect(logo.headers()["content-security-policy"]).toContain("default-src 'none'");
  const logoBody = await logo.text();
  expect(logoBody).toContain("<circle");
  expect(logoBody).not.toMatch(/script|onload|alert/);

  // a file that is not an image is refused
  await visibleTestId(page, "profile-form")
    .getByLabel("Upload logo")
    .setInputFiles({ name: "x.png", mimeType: "image/png", buffer: Buffer.from("not really a png") });
  await visibleTestId(page, "profile-form").getByRole("button", { name: "Save" }).click();
  await expect(page.locator('p[role="alert"]:visible')).toContainText("PNG, JPEG or SVG");

  // server PDF in both languages
  for (const locale of ["en", "hi"]) {
    const pdf = await page.request.get(`/api/pro/reports/${chartId}?locale=${locale}`, { timeout: 60_000 });
    expect(pdf.status()).toBe(200);
    expect(pdf.headers()["content-type"]).toBe("application/pdf");
    expect(pdf.headers()["content-disposition"]).toContain(`Meera-Sharma-kundali-${locale}.pdf`);
    expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
  }

  // print view (browser Save as PDF fallback): toolbar on screen, app chrome hidden in print
  await page.goto(`/en/print/chart/${chartId}`);
  await expect(visibleTestId(page, "report-pandit")).toContainText("Pandit Ravi Shastri");
  await expect(visibleTestId(page, "report-notes")).toContainText("Discussed Saturn period.");
  await expect(visibleTestId(page, "report-toolbar")).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(page.getByTestId("report-toolbar")).toBeHidden();
  await expect(page.locator("header.sticky")).toBeHidden();
  await page.emulateMedia({ media: "screen" });

  // search
  await page.goto("/en/pro/clients?q=meera");
  await expect(page.getByRole("link", { name: "Meera Sharma" }).first()).toBeVisible();
  await page.goto("/en/pro/clients?q=zzzz");
  await expect(page.getByText("No clients match.")).toBeVisible();

  // another account sees none of it
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();
  await signUpAndVerify(page, "en", "outsider");
  for (const url of [clientUrl, `/en/pro/charts/${chartId}`, `/en/print/chart/${chartId}`]) {
    await page.goto(url);
    await expect(page.getByText("This page could not be found")).toBeVisible();
  }
  expect((await page.request.get(`/api/pro/reports/${chartId}`)).status()).toBe(404);
});

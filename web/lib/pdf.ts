import { type Browser, chromium } from "playwright-core";

// PDF generation (spec A31). Everything goes through renderPdf(): to move generation to a
// queue worker later, replace this function's body with "enqueue + wait" and keep callers.
let browser: Promise<Browser> | null = null;

async function getBrowser(): Promise<Browser> {
  browser ??= chromium.launch();
  const b = await browser.catch((e: unknown) => {
    browser = null;
    throw e;
  });
  if (b.isConnected()) return b;
  browser = null;
  return getBrowser();
}

export type PdfOptions = { footer?: string };

/** Render a page (absolute URL, reachable from this server) to an A4 PDF using print CSS. */
export async function renderPdf(url: string, opts: PdfOptions = {}): Promise<Uint8Array> {
  const context = await (await getBrowser()).newContext();
  try {
    const page = await context.newPage();
    await page.emulateMedia({ media: "print" });
    const res = await page.goto(url, { waitUntil: "networkidle", timeout: 30_000 });
    if (!res?.ok()) throw new Error(`print page ${res?.status() ?? "no response"}`);
    await page.evaluate(() => document.fonts.ready);
    const footer = (opts.footer ?? "").replace(/[<>&]/g, "");
    return await page.pdf({
      format: "A4",
      printBackground: true,
      margin: { top: "12mm", bottom: "16mm", left: "12mm", right: "12mm" },
      displayHeaderFooter: true,
      headerTemplate: "<span></span>",
      footerTemplate: `<div style="font-size:8px;width:100%;padding:0 12mm;display:flex;justify-content:space-between;color:#555"><span>${footer}</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`,
    });
  } finally {
    await context.close();
  }
}

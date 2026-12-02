import DOMPurify from "isomorphic-dompurify";

// Pandit logo uploads (spec A32): PNG, JPEG or SVG by content (never the declared type),
// max 300 KB, SVG sanitized. Served with a restrictive CSP as a second line of defence.
export const MAX_LOGO_BYTES = 300 * 1024;
export type LogoType = "image/png" | "image/jpeg" | "image/svg+xml";
export type LogoCheck =
  { ok: true; data: Uint8Array; contentType: LogoType } | { ok: false; error: "empty" | "tooLarge" | "type" | "svg" };

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const SVG_START = /^(<\?xml[^>]*\?>\s*)?(<!--[\s\S]*?-->\s*)*(<!DOCTYPE svg[^>]*>\s*)?<svg[\s>]/i;

export function sniffType(b: Uint8Array): LogoType | null {
  if (b.length >= 8 && PNG.every((x, i) => b[i] === x)) return "image/png";
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  const head = new TextDecoder().decode(b.subarray(0, 2048)).trimStart(); // TextDecoder drops a BOM
  return SVG_START.test(head) ? "image/svg+xml" : null;
}

// Only same-document references (#id) survive; external URLs could track or load content.
// Registered once: the DOMPurify instance is shared by the module.
DOMPurify.addHook("uponSanitizeAttribute", (_node, data) => {
  if ((data.attrName === "href" || data.attrName === "xlink:href") && !data.attrValue.trim().startsWith("#"))
    data.keepAttr = false;
});

/** Strips scripts, event handlers, foreignObject, <style>, embedded images and external refs. */
export function sanitizeSvg(text: string): string | null {
  const clean = DOMPurify.sanitize(text, {
    USE_PROFILES: { svg: true, svgFilters: true },
    FORBID_TAGS: ["script", "foreignObject", "style", "image", "iframe", "a"],
    FORBID_ATTR: ["onload", "onerror", "onclick", "onmouseover", "onbegin", "onend"],
  });
  return /^<svg[\s>]/i.test(clean.trim()) ? clean.trim() : null;
}

export function checkLogo(bytes: Uint8Array): LogoCheck {
  if (bytes.byteLength === 0) return { ok: false, error: "empty" };
  if (bytes.byteLength > MAX_LOGO_BYTES) return { ok: false, error: "tooLarge" };
  const type = sniffType(bytes);
  if (!type) return { ok: false, error: "type" };
  if (type !== "image/svg+xml") return { ok: true, data: bytes, contentType: type };
  const clean = sanitizeSvg(new TextDecoder().decode(bytes));
  if (!clean) return { ok: false, error: "svg" };
  return { ok: true, data: new TextEncoder().encode(clean), contentType: type };
}

/** Headers for serving stored logos: no script execution, no external loads, no sniffing. */
export const LOGO_HEADERS = {
  "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox",
  "x-content-type-options": "nosniff",
  "cache-control": "public, max-age=31536000, immutable",
} as const;

import { describe, expect, it } from "vitest";
import { checkLogo, MAX_LOGO_BYTES, sanitizeSvg, sniffType } from "./logo";

const enc = (s: string) => new TextEncoder().encode(s);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0]);

describe("sniffType: by content, never by name", () => {
  it("recognises PNG, JPEG and SVG", () => {
    expect(sniffType(PNG)).toBe("image/png");
    expect(sniffType(JPEG)).toBe("image/jpeg");
    expect(sniffType(enc('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toBe("image/svg+xml");
    expect(sniffType(enc('﻿<?xml version="1.0"?>\n<!-- logo -->\n<svg width="1">'))).toBe("image/svg+xml");
  });
  it("rejects other content", () => {
    expect(sniffType(enc("GIF89a"))).toBeNull();
    expect(sniffType(enc("<html><svg></svg></html>"))).toBeNull();
    expect(sniffType(enc("%PDF-1.7"))).toBeNull();
  });
});

describe("sanitizeSvg", () => {
  const svg = (inner: string, attrs = "") => `<svg xmlns="http://www.w3.org/2000/svg" ${attrs}>${inner}</svg>`;

  it("removes scripts, event handlers and javascript: links", () => {
    const out = sanitizeSvg(
      svg(
        '<script>alert(1)</script><circle r="5" onclick="alert(2)"/><a href="javascript:alert(3)"><rect/></a>',
        'onload="alert(4)"',
      ),
    )!;
    expect(out).toMatch(/^<svg/);
    expect(out).toContain("<circle");
    for (const bad of ["<script", "alert", "onclick", "onload", "javascript:"]) expect(out).not.toContain(bad);
  });

  it("removes foreignObject, style blocks, embedded images and external references", () => {
    const out = sanitizeSvg(
      svg(
        "<foreignObject><div>x</div></foreignObject><style>@import url(http://evil)</style>" +
          '<image href="http://evil/p.png"/><use href="http://evil/s.svg#a"/><use href="#local"/>' +
          '<g id="local"><path d="M0 0L1 1"/></g>',
      ),
    )!;
    for (const bad of ["foreignObject", "<style", "<image", "evil"]) expect(out).not.toContain(bad);
    expect(out).toContain('<g id="local"><path'); // ordinary shapes survive
    // (DOMPurify also drops <use> entirely, local references included: stricter, and safe.)
  });

  it("returns null when nothing usable is left", () => {
    expect(sanitizeSvg("<script>alert(1)</script>")).toBeNull();
  });
});

describe("checkLogo", () => {
  it("accepts images and sanitizes SVG", () => {
    expect(checkLogo(PNG)).toMatchObject({ ok: true, contentType: "image/png" });
    const r = checkLogo(enc('<svg xmlns="http://www.w3.org/2000/svg"><script>x</script><rect/></svg>'));
    expect(r.ok && new TextDecoder().decode(r.data)).not.toContain("script");
  });
  it("rejects empty, oversize and unknown files", () => {
    expect(checkLogo(new Uint8Array())).toEqual({ ok: false, error: "empty" });
    const big = new Uint8Array(MAX_LOGO_BYTES + 1);
    big.set(PNG);
    expect(checkLogo(big)).toEqual({ ok: false, error: "tooLarge" });
    expect(checkLogo(enc("hello"))).toEqual({ ok: false, error: "type" });
  });
});

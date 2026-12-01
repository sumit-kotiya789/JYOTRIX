import { describe, expect, it } from "vitest";
import { MODES, PALETTES, THEMES } from "./themes";

// WCAG 2.x relative luminance / contrast ratio
const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe("theme palettes pass WCAG AA", () => {
  for (const t of THEMES)
    for (const m of MODES) {
      const p = PALETTES[t][m];
      it(`${t}/${m}`, () => {
        for (const surface of [p.bg, p.card]) {
          expect(contrast(p.fg, surface)).toBeGreaterThanOrEqual(4.5); // body text
          expect(contrast(p.muted, surface)).toBeGreaterThanOrEqual(4.5); // secondary text
          expect(contrast(p.accent, surface)).toBeGreaterThanOrEqual(4.5); // accent used for small labels too
        }
      });
    }
});

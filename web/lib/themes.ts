// Single source of truth for theme colours: CSS variables, picker swatches and the AA test.
export const THEMES = ["terracotta", "navy", "sage", "plum"] as const;
export const MODES = ["dark", "light"] as const;
export type Theme = (typeof THEMES)[number];
export type Mode = (typeof MODES)[number];
export type Palette = { bg: string; card: string; accent: string; fg: string; muted: string };

export const THEME_COOKIE = "jx-theme";
export const MODE_COOKIE = "jx-mode";
export const DEFAULT_THEME: Theme = "terracotta";
export const DEFAULT_MODE: Mode = "dark";

export const PALETTES: Record<Theme, Record<Mode, Palette>> = {
  terracotta: {
    dark: { bg: "#6E2A17", card: "#8A3A22", accent: "#E8C9A0", fg: "#F6E7D4", muted: "#EBCFB8" },
    light: { bg: "#F5ECE2", card: "#FBF6F0", accent: "#8A3A22", fg: "#3B1A10", muted: "#6B4536" },
  },
  navy: {
    dark: { bg: "#0D1F3F", card: "#16305C", accent: "#D9B77E", fg: "#E6ECF5", muted: "#B8C4D8" },
    light: { bg: "#ECEFF5", card: "#F8F9FC", accent: "#7F5B1C", fg: "#0D1F3F", muted: "#44546E" },
  },
  sage: {
    dark: { bg: "#2C3A33", card: "#3B4D43", accent: "#C9D6C4", fg: "#E9EFE6", muted: "#BFCBBB" },
    light: { bg: "#EBF0E9", card: "#F7F9F5", accent: "#46604F", fg: "#1F2B25", muted: "#4E5E55" },
  },
  plum: {
    dark: { bg: "#221A1E", card: "#33262D", accent: "#D8A88A", fg: "#F0E4DF", muted: "#CDBAB4" },
    light: { bg: "#F3ECEF", card: "#FBF7F8", accent: "#7A4636", fg: "#2A1F24", muted: "#5E4A52" },
  },
};

export const themeCss = THEMES.flatMap((t) =>
  MODES.map((m) => {
    const p = PALETTES[t][m];
    return `[data-theme="${t}"][data-mode="${m}"]{--bg:${p.bg};--card:${p.card};--accent:${p.accent};--fg:${p.fg};--muted:${p.muted};color-scheme:${m}}`;
  }),
).join("");

// Runs before first paint: applies the saved theme so static HTML never flashes the default.
export const themeInitScript = `(function(){try{var c=document.cookie,d=document.documentElement,t=/(?:^|; )${THEME_COOKIE}=(\\w+)/.exec(c),m=/(?:^|; )${MODE_COOKIE}=(\\w+)/.exec(c);if(t&&${JSON.stringify(THEMES)}.indexOf(t[1])>-1)d.dataset.theme=t[1];if(m&&${JSON.stringify(MODES)}.indexOf(m[1])>-1)d.dataset.mode=m[1]}catch(e){}})()`;

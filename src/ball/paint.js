import { fromOklab, readColor, toGamma, toOklab } from "./color.js";
import { clamp, conjugate, rotate } from "./math.js";
import { PATTERNS, PRESETS, patternAt } from "./patterns.js";

export const PALETTES = ["random", "gradient"];

const EASINGS = [
  (t) => t,
  (t) => t * t,
  (t) => 1 - (1 - t) ** 2,
  (t) => (1 - Math.cos(t * Math.PI)) / 2,
  (t) => Math.sin((t * Math.PI) / 2),
  (t) => 1 - Math.cos((t * Math.PI) / 2),
];

const between = (min, max) => min + Math.random() * (max - min);
const any = (list) => list[Math.floor(Math.random() * list.length)];

function inGamut(L, chroma, angle) {
  let c = chroma;
  let rgb = fromOklab([L, c * Math.cos(angle), c * Math.sin(angle)]);
  while (rgb.some((v) => v < 0 || v > 1) && c > 0.001) {
    c *= 0.94;
    rgb = fromOklab([L, c * Math.cos(angle), c * Math.sin(angle)]);
  }
  return rgb.map((v) => clamp(v, 0, 1));
}

function toHex(rgb) {
  return `#${rgb
    .map((v) =>
      Math.round(toGamma(v) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

function randomPalette() {
  const count = 3 + Math.floor(Math.random() * 5);
  const start = Math.random() * Math.PI * 2;
  const turn = (Math.random() < 0.5 ? -1 : 1) * between(0.6, 3.4);
  const dark = between(0.38, 0.55);
  const light = between(0.78, 0.94);
  const [from, to] = Math.random() < 0.5 ? [dark, light] : [light, dark];
  const peak = between(0.1, 0.2);
  const edge = between(0.03, 0.1);
  const [hueEase, lightEase] = [any(EASINGS), any(EASINGS)];
  return Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1);
    const L = from + (to - from) * lightEase(t);
    const chroma = edge + (peak - edge) * Math.sin(t * Math.PI);
    return inGamut(L, chroma, start + turn * hueEase(t));
  });
}

export function createPaint() {
  const palettes = Object.fromEntries(PALETTES.map((kind) => [kind, []]));
  const fixed = {};
  const resolve = (name, list) => (fixed[name] ??= list.map(readColor));
  const colorsOf = (name) => {
    if (name in palettes) return palettes[name];
    if (name in PRESETS) return resolve(name, PRESETS[name]);
    if (name in PATTERNS) return resolve(name, PATTERNS[name].colors);
    return [];
  };
  let mode = "theme";
  let custom = "#2340c8";
  let themed = [0, 0, 1];
  let color = themed;
  let hue = 0;

  function pick() {
    if (mode === "theme" || mode === "cycle") return themed;
    if (mode === "custom") return readColor(custom);
    return colorsOf(mode)[0] ?? themed;
  }

  function contact(rotation) {
    if (mode in PATTERNS) {
      return patternAt(PATTERNS[mode].id, rotate(conjugate(rotation), [0, 0, 1]), colorsOf(mode));
    }
    const colors = colorsOf(mode);
    const n = colors.length;
    const t = Math.acos(clamp(rotate(rotation, [0, 0, -1])[2], -1, 1)) / Math.PI;
    if (mode === "gradient") {
      const f = clamp(t * (n - 1), 0, n - 1);
      const i = Math.min(Math.floor(f), n - 2);
      return colors[i].map((v, c) => v + (colors[i + 1][c] - v) * (f - i));
    }
    return colors[clamp(Math.floor(t * n), 0, n - 1)];
  }

  return {
    get color() {
      return color;
    },

    get swatches() {
      return colorsOf(mode);
    },

    get pattern() {
      return PATTERNS[mode]?.id ?? 0;
    },

    readTheme() {
      themed = readColor(
        getComputedStyle(document.documentElement).getPropertyValue("--color-accent"),
      );
      color = pick();
    },

    select(nextMode, nextCustom) {
      mode = nextMode;
      custom = nextCustom;
      hue = 0;
      color = pick();
    },

    shuffle(kind) {
      palettes[kind] = randomPalette();
      const palette = palettes[kind].map(toHex);
      const step = 100 / palette.length;
      const stops =
        kind === "gradient"
          ? palette
          : palette.map((css, i) => `${css} ${i * step}% ${(i + 1) * step}%`);
      return `conic-gradient(${stops.join(", ")})`;
    },

    cycle(distance) {
      if (distance <= 0 || mode !== "cycle") return;
      hue += distance * 0.0015;
      const [lightness, a, b] = toOklab(themed);
      const L = Math.min(lightness + 0.15, 0.9);
      const angle = Math.atan2(b, a) + hue;
      let chroma = Math.hypot(a, b);
      let next = fromOklab([L, chroma * Math.cos(angle), chroma * Math.sin(angle)]);
      while (next.some((v) => v < 0 || v > 1) && chroma > 0.001) {
        chroma *= 0.95;
        next = fromOklab([L, chroma * Math.cos(angle), chroma * Math.sin(angle)]);
      }
      color = next.map((v) => clamp(v, 0, 1));
    },

    ink(rotation) {
      const striped = colorsOf(mode).length > 0;
      return (striped ? contact(rotation) : color).map(toGamma);
    },
  };
}

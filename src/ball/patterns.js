export const SEAM = 0.07;

export const PATTERNS = {
  pokeball: { id: 1, colors: ["#ff4100", "#ffffff", "#000000"] },
  beach: {
    id: 2,
    colors: ["#e63946", "#ffd60a", "#1d70d6", "#2a9d8f", "#ff7f11", "#f4f1ea", "#f7f5ef"],
  },
  stripe: { id: 3, colors: ["#c1121f", "#f7f5ef"] },
  tennis: { id: 4, colors: ["#d4ec3f", "#f7f7f2"] },
  basketball: { id: 5, colors: ["#d9661f", "#1a1a1a"] },
  candy: { id: 7, colors: ["#e63946", "#f7f5ef"] },
};

export const PRESETS = {
  sunset: ["#ff5f6d", "#ff8a5c", "#ffb26b", "#ffd88a"],
  ocean: ["#03045e", "#0077b6", "#00b4d8", "#90e0ef"],
  pastel: ["#ffadad", "#ffd6a5", "#fdffb6", "#caffbf", "#9bf6ff", "#bdb2ff"],
  forest: ["#1b4332", "#2d6a4f", "#52b788", "#b7e4c7"],
  neon: ["#ff006e", "#fb5607", "#ffbe0b", "#3a86ff", "#8338ec"],
};

const turn = (x, z) => Math.atan2(z, x) / (Math.PI * 2) + 0.5;

export function patternAt(id, [x, y, z], colors) {
  switch (id) {
    case 1:
      if (Math.abs(y) < SEAM) return colors[2];
      return y > 0 ? colors[0] : colors[1];
    case 2:
      if (Math.abs(y) > 0.9) return colors[6];
      return colors[Math.min(Math.floor(turn(x, z) * 6), 5)];
    case 3:
      return Math.abs(y) < 0.42 ? colors[0] : colors[1];
    case 4:
      return Math.abs(z - 1.2 * (x * x - y * y)) < 0.06 ? colors[1] : colors[0];
    case 5: {
      const curve = Math.abs(Math.abs(x) - (0.42 + 0.55 * y * y)) / Math.hypot(1, 1.1 * y);
      const line = Math.min(Math.abs(x), Math.abs(y), curve);
      return line < 0.034 ? colors[1] : colors[0];
    }
    case 7: {
      const s = (((turn(x, z) * 3 + y * 1.2) % 1) + 1) % 1;
      return Math.abs(s - 0.5) - 0.25 > 0 ? colors[1] : colors[0];
    }
    default:
      return colors[0];
  }
}

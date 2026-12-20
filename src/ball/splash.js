const between = (min, max) => min + Math.random() * (max - min);

export function drawSplash({ angle, spread, count, reach, radius, unit, ink, scale = 1 }) {
  const dabs = [];
  let extent = radius;

  for (let n = 0; n < count; n++) {
    const roll = Math.random();
    const size = unit * scale * (0.035 + Math.random() ** 2.2 * 0.15);
    const direction = angle + (Math.random() - 0.5) * spread;
    const distance = radius * 0.6 + unit * Math.random() ** 0.8 * reach;
    const length = size * between(2, 6) * (0.6 + reach * 0.4);
    const shade = between(0.86, 1.1);
    const lift = between(0, 0.05);
    const color = ink.map((v) => Math.min(v * shade + lift, 1));
    const cos = Math.cos(direction);
    const sin = Math.sin(direction);
    const put = (along, across, r) => {
      const x = cos * (distance + along) - sin * across;
      const y = sin * (distance + along) + cos * across;
      dabs.push(x, y, Math.max(r, 0.6), ...color);
      extent = Math.max(extent, Math.hypot(x, y) + r);
    };

    if (roll < 0.5) {
      put(0, 0, size);
      for (let along = size * 0.4; along < length;) {
        const r = size * (1 - along / length) ** 1.2 * 0.95;
        if (r < 0.5) break;
        put(-along, 0, r);
        along += Math.max(0.4, r * 0.55);
      }
      for (let i = Math.floor(between(0, 3)); i > 0; i--) {
        put(size * between(1.8, 4.5), size * between(-0.6, 0.6), size * between(0.15, 0.4));
      }
    } else if (roll < 0.8) {
      put(0, 0, size * 0.9);
      const lobes = 5 + Math.floor(Math.random() * 3);
      for (let i = 0; i < lobes; i++) {
        const a = (i / lobes) * Math.PI * 2 + between(-0.3, 0.3);
        const d = size * between(0.35, 0.6);
        put(Math.cos(a) * d, Math.sin(a) * d, size * between(0.45, 0.75));
      }
      for (let i = Math.floor(between(1, 4)); i > 0; i--) {
        const a = Math.random() * Math.PI * 2;
        const d = size * between(1.9, 3.2);
        put(Math.cos(a) * d, Math.sin(a) * d, size * between(0.12, 0.3));
      }
    } else {
      for (let i = Math.floor(between(4, 9)); i > 0; i--) {
        put(size * between(-1, 4), size * between(-1.5, 1.5), size * between(0.08, 0.28));
      }
    }
  }

  return { dabs: new Float32Array(dabs), extent };
}

import { clamp } from "./math.js";

const AHEAD = 3000;
const BEHIND = 200000;
const LEAP = 20000;

export function createPath(random = Math.random) {
  const points = [{ at: 0, x: 0.5, y: 0.5 }];
  const between = (min, max) => min + random() * (max - min);
  const last = () => points.at(-1);
  const push = (gap, x, y) =>
    points.push({ at: last().at + gap, x: clamp(x, 0.15, 0.85), y: clamp(y, 0.3, 0.7) });

  const moves = [
    [0.5, () => push(between(650, 1100), between(0.2, 0.8), between(0.38, 0.62))],
    [
      0.32,
      () => {
        const { x } = last();
        const swing = between(0.12, 0.22) * (x < 0.5 ? 1 : -1);
        push(between(450, 700), x + swing, between(0.4, 0.6));
        push(between(450, 700), x + swing * 2, between(0.4, 0.6));
      },
    ],
    [0.18, () => push(between(700, 1200), last().x + between(-0.05, 0.05), 0.5)],
  ];

  function step() {
    let roll = random();
    for (const [weight, move] of moves) {
      roll -= weight;
      if (roll <= 0) return move();
    }
    moves[0][1]();
  }

  function extend(run) {
    if (run < points[0].at) points.splice(0, points.length, { ...points[0], at: run - AHEAD });
    if (last().at < run - LEAP) points.push({ ...last(), at: run - AHEAD });
    while (last().at < run + AHEAD) step();
    while (points.length > 3 && points[1].at < run - BEHIND) points.shift();
  }

  function at(run) {
    extend(run);
    let low = 0;
    let high = points.length - 1;
    while (high - low > 1) {
      const mid = (low + high) >> 1;
      if (points[mid].at <= run) low = mid;
      else high = mid;
    }
    const p0 = points[Math.max(low - 1, 0)];
    const p1 = points[low];
    const p2 = points[low + 1];
    const p3 = points[Math.min(low + 2, points.length - 1)];
    const t = clamp((run - p1.at) / (p2.at - p1.at), 0, 1);
    const curve = (a, b, c, d) =>
      0.5 *
      (2 * b +
        (c - a) * t +
        (2 * a - 5 * b + 4 * c - d) * t * t +
        (3 * b - a - 3 * c + d) * t * t * t);
    return [clamp(curve(p0.x, p1.x, p2.x, p3.x), 0, 1), clamp(curve(p0.y, p1.y, p2.y, p3.y), 0, 1)];
  }

  return { at };
}

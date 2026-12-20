export const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

export function normalize([x, y, z]) {
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
}

export function rotate([qx, qy, qz, qw], [x, y, z]) {
  const tx = 2 * (qy * z - qz * y);
  const ty = 2 * (qz * x - qx * z);
  const tz = 2 * (qx * y - qy * x);
  return [
    x + qw * tx + qy * tz - qz * ty,
    y + qw * ty + qz * tx - qx * tz,
    z + qw * tz + qx * ty - qy * tx,
  ];
}

export function conjugate([x, y, z, w]) {
  return [-x, -y, -z, w];
}

export function spin(q, [wx, wy, wz], dt) {
  const angle = Math.hypot(wx, wy, wz) * dt;
  if (angle < 1e-6) return q;
  const s = Math.sin(angle / 2) / (angle / dt);
  const [ax, ay, az, aw] = [wx * s, wy * s, wz * s, Math.cos(angle / 2)];
  const [bx, by, bz, bw] = q;
  const r = [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz,
  ];
  const length = Math.hypot(...r);
  return r.map((v) => v / length);
}

export function axes(rotation) {
  const inverse = conjugate(rotation);
  return [
    ...rotate(inverse, [1, 0, 0]),
    ...rotate(inverse, [0, 1, 0]),
    ...rotate(inverse, [0, 0, 1]),
  ];
}

export function spline(p0, p1, p2, p3) {
  const knot = (a, b) => Math.sqrt(Math.hypot(b.x - a.x, b.y - a.y)) || 1e-4;
  const t1 = knot(p0, p1);
  const t2 = t1 + knot(p1, p2);
  const t3 = t2 + knot(p2, p3);
  const lerp = (u, v, from, to, t) => u + ((v - u) * (t - from)) / (to - from);
  const axis = (a, b, c, d, t) => {
    const ab = lerp(a, b, 0, t1, t);
    const bc = lerp(b, c, t1, t2, t);
    const cd = lerp(c, d, t2, t3, t);
    return lerp(lerp(ab, bc, 0, t2, t), lerp(bc, cd, t1, t3, t), t1, t2, t);
  };
  return (k) => {
    const t = t1 + (t2 - t1) * k;
    return [axis(p0.x, p1.x, p2.x, p3.x, t), axis(p0.y, p1.y, p2.y, p3.y, t)];
  };
}

import {
  BAND,
  BOUNCE,
  DAMPING,
  FRICTION,
  GRAVITY,
  JUMP,
  KEEP,
  LAMP,
  LIGHT,
  MAX_POINTS,
  MAX_SPLASHES,
  NARROW,
  STIFFNESS,
  SWELL,
  THIN,
  TILT,
  TOP_SPEED,
  TRAIL_LIFE,
  TURN,
  RISE,
  WIDE,
} from "./constants.js";
import { readColor } from "./color.js";
import { normalize, spin } from "./math.js";
import { createGauge, PIXELS_PER_METER } from "./gauge.js";
import { createHint } from "./hint.js";
import { createMenu } from "./menu.js";
import { createPath } from "./path.js";
import { PALETTES, createPaint } from "./paint.js";
import { PATTERNS, PRESETS } from "./patterns.js";
import { createSphere, createTrail } from "./renderer.js";
import { drawSplash } from "./splash.js";
import { scribble } from "./handwriting.js";

const moving = matchMedia("(prefers-reduced-motion: no-preference)");
const coarse = matchMedia("(hover: none), (pointer: coarse)");

const HINTS = {
  start: () => [coarse.matches ? "Swipe up to run" : "Click the ball to play"],
  play: () => ["Move to roll", "Click to jump", "Scroll to run", "Double-click to let go"],
  keys: () => ["Arrow keys on the ruler to run", "Esc to let go"],
  still: () => [
    moving.matches ? "This page needs WebGL2 to run" : "Animation is off: reduced motion is on",
  ],
};

function element(tag, className, hidden = true) {
  const node = document.createElement(tag);
  node.className = className;
  if (hidden) node.setAttribute("aria-hidden", "true");
  return node;
}

const trailCanvas = element("canvas", "ball__trail");
const marks = element("div", "ball__marks");
const MARK_EVERY = 100;
let marked = "";
const sphereCanvas = element("canvas", "ball__sphere");
const shadow = element("div", "ball__shadow");
const contact = element("div", "ball__contact");
const handle = element("button", "ball__handle", false);
handle.type = "button";
handle.setAttribute("aria-label", "Play with the ball");

const sphere = createSphere(sphereCanvas);
const trail = createTrail(trailCanvas);
const paint = createPaint();
const hint = createHint();
const gauge = createGauge({
  every: MARK_EVERY,
  onDrag(distance) {
    plunge = Math.max(0, plunge + distance);
    glide = 0;
    rise = 1;
    wake();
  },
});
let menu = null;

const OPENINGS = [
  "theme",
  "theme",
  "cycle",
  ...PALETTES,
  ...Object.keys(PRESETS),
  ...Object.keys(PATTERNS),
];

function shuffled(list) {
  const items = [...list];
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

function opening() {
  if (new URLSearchParams(location.search).has("cl")) return "theme";
  let bag = [];
  let previous = null;
  try {
    ({ bag = [], previous = null } = JSON.parse(localStorage.getItem("opening")) ?? {});
  } catch {}
  bag = bag.filter((item) => OPENINGS.includes(item));
  if (!bag.length) bag = shuffled(OPENINGS);
  const spot = bag.findLastIndex((item) => item !== previous);
  const [next] = bag.splice(spot < 0 ? -1 : spot, 1);
  try {
    localStorage.setItem("opening", JSON.stringify({ bag, previous: next }));
  } catch {}
  return next;
}

let settings = {
  color: opening(),
  custom: "#ff3d7f",
};

let unit = 0;
let radius = 0;
let pixelRatio = 1;
let pageHeight = 0;
let runout = 0;
let band = null;
let bandWidth = 0;
let bandHeight = 0;

let position = null;
let velocity = [0, 0];
let height = 0;
let lift = 0;
let spinning = [0, 0, 0];
let rotation = [0, 0, 0, 1];
let target = null;
let parked = true;
let tilt = null;
let finger = null;
let level = null;
let glare = null;
let lamp = LIGHT;

let points = [];
let splashes = [];
let stroke = 0;
let deepest = 0;
let ink = [0, 0, 0];
let rolling = 0;
let lastTap = null;
let keyed = false;
let charge = 0;
const CHARGE = 650;
let squish = 0;
let squishSpeed = 0;
let letGoAt = -Infinity;
let ground = [1, 1, 1];

let depth = 0;
let depthSpeed = 0;
let plunge = 0;
let rise = 1;
let glide = 0;
let fling = 0;
let swipe = null;
let flow = null;
let touching = false;
let wheeling = false;
let wheel = null;
let settle = 0;
const DRIFT = 0.7;
let handed = false;
let lastScroll = 0;

let last = 0;
let frame = 0;
let viewWidth = 0;
let viewHeight = 0;
let scrollLimit = 0;
let reach = 0;
let hug = 0;

function resize() {
  pixelRatio = devicePixelRatio || 1;
  unit = sphereCanvas.offsetWidth / 2;
  radius = unit;
  pageHeight = Math.max(document.body.offsetHeight, innerHeight);
  runout = document.querySelector(".runout")?.offsetHeight ?? 0;
  ({
    clientWidth: viewWidth,
    clientHeight: viewHeight,
    scrollHeight: scrollLimit,
  } = document.documentElement);
  reach = shadow.offsetWidth / 2;
  hug = contact.offsetWidth / 2;
  const width = viewWidth;
  const height = Math.min(Math.ceil(innerHeight * BAND), pageHeight);
  if (width !== bandWidth || height !== bandHeight || trailCanvas.width !== width * pixelRatio) {
    bandWidth = width;
    bandHeight = height;
    trailCanvas.width = width * pixelRatio;
    trailCanvas.height = height * pixelRatio;
    trailCanvas.style.width = `${width}px`;
    trailCanvas.style.height = `${height}px`;
    marks.style.height = `${height}px`;
  }
  marked = "";
  band = null;
  const size = Math.ceil(unit * 2.6 * pixelRatio);
  if (sphereCanvas.width !== size) {
    sphereCanvas.width = sphereCanvas.height = size;
    sphere.invalidate();
  }
}

function camera() {
  return scrollY + depth;
}

function overrun() {
  return Math.max(0, scrollY) + depth;
}

let path = createPath();

function home() {
  const [width, height] = [viewWidth, viewHeight];
  const run = overrun();
  const t = Math.min(run / innerHeight, 1);
  const ease = t * t * (3 - 2 * t);
  const margin = radius * 1.3;
  const [px] = path.at(run);
  const x = margin + px * Math.max(width - 2 * margin, 0);
  return [width / 2 + (x - width / 2) * ease, height / 2];
}

function slide() {
  const view = camera();
  const limit = Math.max(0, pageHeight - bandHeight) + depth;
  if (band === null || band > limit || view < band || view + innerHeight > band + bandHeight) {
    const centered = view - (bandHeight - innerHeight) / 2;
    band = Math.min(Math.max(centered, 0), limit);
  }
  trailCanvas.style.translate = `0 ${band - depth}px`;
  marks.style.translate = trailCanvas.style.translate;
  milestones();
}

function milestones() {
  const step = MARK_EVERY * PIXELS_PER_METER;
  const offset = innerHeight / 2;
  const first = Math.max(1, Math.ceil((band - offset) / step));
  const last = Math.floor((band + bandHeight - offset) / step);
  const key = `${first}:${last}:${band}`;
  if (key === marked) return;
  marked = key;
  const nodes = [];
  for (let k = first; k <= last; k++) {
    const node = marks.children[nodes.length] ?? element("div", "ball__mark");
    node.style.translate = `0 ${k * step + offset - band}px`;
    const id = `${k}:${bandWidth}`;
    if (node.dataset.id !== id) {
      node.dataset.id = id;
      node.innerHTML = sketch(k);
    }
    nodes.push(node);
  }
  marks.replaceChildren(...nodes);
}

function sketch(k) {
  let seed = k * 9301 + 49297;
  const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const line = (lift, wobble) => {
    let y = lift + (random() - 0.5) * wobble;
    let d = `M0 ${y.toFixed(2)}`;
    for (let x = 0; x < bandWidth;) {
      const run = 60 + random() * 90;
      const next = lift + (random() - 0.5) * wobble;
      d += ` Q${(x + run / 2).toFixed(1)} ${(y + next + (random() - 0.5) * wobble).toFixed(2)} ${(x + run).toFixed(1)} ${next.toFixed(2)}`;
      x += run;
      y = next;
    }
    return d;
  };
  const meters = k * MARK_EVERY;
  const [value, unit] = meters < 1000 ? [meters, "m"] : [meters / 1000, "km"];
  const tilt = ((random() - 0.5) * 4).toFixed(2);
  const size = 46;
  const digits = scribble(String(value), { size, random });
  const label = scribble(unit, { size, random, scale: 0.42, x: digits.width + 2 });
  const strokes = [...digits.strokes, ...label.strokes]
    .map(([main, echo]) => `<path d="${main}"/><path class="ball__line--echo" d="${echo}"/>`)
    .join("");
  const wide = Math.ceil(label.width + 16);
  return `<svg class="ball__line" width="${bandWidth}" height="12" viewBox="0 -6 ${bandWidth} 12"><path d="${line(0, 2.6)}"/><path class="ball__line--echo" d="${line(1.8, 3.4)}"/></svg><svg class="ball__label" style="rotate:${tilt}deg" width="${wide}" height="${size + 8}" viewBox="-4 -4 ${wide} ${size + 8}">${strokes}</svg>`;
}

function lasting(item) {
  item.kept ??= runout > 0 && item.y >= pageHeight - runout;
  return item.kept && !item.expired;
}

function life(item, now) {
  return lasting(item) ? 1 : 1 - (now - item.time) / TRAIL_LIFE;
}

function retire(now) {
  deepest = Math.max(deepest, position[1]);
  const limit = deepest - KEEP * innerHeight;
  for (const items of [points, splashes]) {
    for (const item of items) {
      if (item.y >= limit || !lasting(item)) continue;
      item.expired = true;
      item.time = now;
    }
  }
  cap(points, MAX_POINTS, now);
  cap(splashes, MAX_SPLASHES, now);
}

function cap(items, max, now) {
  let alive = 0;
  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i];
    if (item.expired || ++alive <= max) continue;
    item.expired = true;
    item.time = now;
  }
}

function prune(now) {
  let broken = false;
  points = points.filter((point) => {
    if (life(point, now) <= 0) return !(broken = true);
    if (broken) point.gap = true;
    broken = false;
    return true;
  });
  splashes = splashes.filter((item) => life(item, now) > 0);
}

function splash(angle, spread, count, reach, now, scale = 1) {
  const { dabs, extent } = drawSplash({ angle, spread, count, reach, radius, unit, ink, scale });
  splashes.push({ x: position[0], y: position[1], dabs, extent, time: now, born: now });
}

function drip(dt, now, carried) {
  rolling += (carried - rolling) * Math.min(dt * 8, 1);
  const speed = Math.hypot(...velocity);
  if (speed >= 160 && Math.random() < dt * Math.min(speed / 320, 6)) {
    const forward = Math.atan2(velocity[1], velocity[0]);
    const side = Math.random() < 0.5 ? -1 : 1;
    const angle = forward + side * (Math.PI / 2 + (Math.random() - 0.3) * 1.1);
    const count = 1 + Math.floor(Math.random() * 3);
    splash(angle, 0.8, count, 0.2 + Math.min(speed / 2000, 0.8), now, 0.7);
  }
  spatter(dt, now);
}

function spatter(dt, now) {
  const pace = Math.abs(rolling);
  if (pace < 100 || Math.random() > dt * Math.min(pace / 60, 24)) return;
  const forward = Math.atan2(velocity[1] + rolling, velocity[0]);
  const burst = Math.random() < 0.3;
  const side = Math.random() < 0.5 ? -1 : 1;
  const angle = burst
    ? forward + Math.PI + (Math.random() - 0.5) * 1.4
    : forward + side * (Math.PI / 2 + (Math.random() - 0.2) * 1.4);
  const count = burst ? 8 + Math.floor(Math.random() * 5) : 3 + Math.floor(Math.random() * 4);
  const reach = 0.45 + Math.min(pace / 1000, 1.6) * (burst ? 1.3 : 1);
  splash(angle, burst ? 1.3 : 1, count, reach, now, burst ? 1.15 : 0.95);
}

function drawSphere() {
  sphere.draw({
    rotation,
    lamp,
    color: paint.color,
    swatches: paint.swatches,
    mode: settings.color,
    pattern: paint.pattern,
    ground,
  });
}

function drawTrail(now) {
  slide();
  trail.draw({
    points,
    splashes,
    band,
    width: bandWidth,
    height: bandHeight,
    ratio: pixelRatio,
    radius,
    life,
    now,
    lamp: LIGHT,
    grain: document.documentElement.dataset.ground === "dark" ? 0.1 : 0.06,
  });
}

function place() {
  const x = position[0];
  const y = position[1] - camera();
  const grow = 1 + height / 500;
  const sink = height === 0 ? unit * squish : 0;
  sphereCanvas.style.translate = `${x - unit}px ${y - unit + sink}px`;
  sphereCanvas.style.scale = `${grow * (1 + squish * 0.8)} ${grow * (1 - squish)}`;
  const slant = Math.min(1.6, Math.hypot(lamp[0], lamp[1]) / Math.max(-lamp[2], 0.01));
  const angle = Math.atan2(-lamp[1], -lamp[0]);
  const cast = slant * (radius * 0.55 + height * 0.7);
  const [dx, dy] = [Math.cos(angle) * cast, Math.sin(angle) * cast];
  const spread = 1 + (height * 0.25) / reach;
  shadow.style.translate = `${x - reach + dx}px ${y - reach + dy}px`;
  shadow.style.rotate = `${angle}rad`;
  shadow.style.scale = `${spread * (1 + slant * 0.3)} ${spread}`;
  shadow.style.opacity = 1 / (1 + height / 70);
  contact.style.translate = `${x - hug + dx * 0.15}px ${y - hug + dy * 0.15}px`;
  contact.style.scale = 1 + height / 120;
  contact.style.opacity = 1 / (1 + height / 10);
  handle.style.translate = `${x - unit}px ${y - unit}px`;
}

function step(now) {
  const dt = Math.min(Math.max((now - last) / 1000, 0), 1 / 30);
  last = now;
  coast(dt);
  const climbing = plunge < depth;
  handed &&= glide > 0;
  if (handed || (Math.abs(plunge - depth) < 0.5 && Math.abs(depthSpeed) < 4)) {
    depth = plunge;
    depthSpeed = 0;
  } else {
    const stiffness = 9;
    depthSpeed += (stiffness * stiffness * (plunge - depth) - 2 * stiffness * depthSpeed) * dt;
    depth = Math.max(0, depth + depthSpeed * dt);
  }
  gauge.update(overrun());
  const shift = camera() - lastScroll;
  lastScroll = camera();
  const jumped = Math.abs(shift) > innerHeight / 2;
  const carried = !jumped && dt > 0 ? shift / dt : 0;
  position = [position[0], position[1] + shift];

  if (parked) target = home();
  const ty = target ? target[1] + camera() : position[1];
  const tx = target ? target[0] : position[0];
  const grounded = height === 0;
  if (grounded) {
    const ax = tilt
      ? TILT * tilt[0] - FRICTION * velocity[0]
      : STIFFNESS * (tx - position[0]) - DAMPING * velocity[0];
    const ay = tilt
      ? TILT * tilt[1] - FRICTION * velocity[1]
      : STIFFNESS * (ty - position[1]) - DAMPING * velocity[1];
    velocity = [velocity[0] + ax * dt, velocity[1] + ay * dt];
    turn(ax, ay, now);
    drip(dt, now, carried);
    spinning = [(velocity[1] + carried) / radius, -velocity[0] / radius, 0];
  } else {
    lift -= GRAVITY * dt;
    height += lift * dt;
    if (height <= 0) land(now);
  }
  const rush = Math.hypot(...velocity) / TOP_SPEED;
  if (rush > 1) velocity = velocity.map((v) => v / rush);
  position = [position[0] + velocity[0] * dt, position[1] + velocity[1] * dt];
  if (tilt) bounce(now);
  rotation = spin(rotation, spinning, dt);
  wobble(dt, now);

  const speed = Math.hypot(velocity[0], velocity[1] + carried);
  if (height === 0) paint.cycle(speed * dt);
  ink = paint.ink(rotation);
  mark(now, { grounded, jumped, climbing, speed, dt });
  retire(now);
  prune(now);

  const lit = aim(dt);
  drawTrail(now);
  drawSphere();
  place();

  const resting =
    !charge &&
    Math.abs(squish) < 0.001 &&
    Math.abs(squishSpeed) < 0.01 &&
    !glide &&
    depth === plunge &&
    lit &&
    height === 0 &&
    speed < 0.5 &&
    Math.hypot(tx - position[0], ty - position[1]) < 0.5;
  frame =
    resting &&
    [points, splashes].every((items) => items.every(lasting)) &&
    splashes.every((item) => now - item.born > 220)
      ? 0
      : requestAnimationFrame(step);
}

function mark(now, { grounded, jumped, climbing, speed, dt }) {
  const previous = points.at(-1);
  if (!previous && speed < 1) return;
  if (height > 0) {
    if (previous) previous.lifted = true;
    return;
  }
  const gap = jumped || !grounded || !previous || previous.lifted;
  const pace = climbing ? speed / rise : speed;
  const goal = radius * (THIN + (WIDE - THIN) * Math.exp(-pace / 200));
  if (gap) stroke = radius * THIN;
  const ease = goal > stroke ? SWELL : NARROW;
  stroke += (goal - stroke) * (1 - Math.exp(-dt / ease));
  if (gap || Math.hypot(position[0] - previous.x, position[1] - previous.y) > 1.5) {
    points.push({
      x: position[0],
      y: position[1],
      width: stroke,
      gap,
      color: ink,
      time: now,
    });
  } else {
    previous.width = stroke;
    previous.time = now;
  }
}

function aim(dt) {
  const goal = glare
    ? normalize([(glare[0] - position[0]) / LAMP, (glare[1] - position[1] + camera()) / LAMP, -1])
    : LIGHT;
  if (Math.hypot(...goal.map((v, i) => v - lamp[i])) < 0.002) {
    lamp = goal;
    return true;
  }
  lamp = normalize(lamp.map((v, i) => v + (goal[i] - v) * (1 - Math.exp(-dt / 0.08))));
  return false;
}

function turn(ax, ay, now) {
  const speed = Math.hypot(...velocity);
  if (speed < 80) return;
  const along = (ax * velocity[0] + ay * velocity[1]) / speed;
  const px = ax - (along * velocity[0]) / speed;
  const py = ay - (along * velocity[1]) / speed;
  const lateral = Math.hypot(px, py);
  if (lateral < TURN || Math.random() > (lateral - TURN) / (TURN * 3)) return;
  const outward = Math.atan2(-py, -px);
  const forward = Math.atan2(velocity[1], velocity[0]);
  const angle = outward + Math.atan2(Math.sin(forward - outward), Math.cos(forward - outward)) / 3;
  splash(angle, 0.9, 1 + Math.floor(Math.random() * 3), 0.5 + speed / 700, now);
}

function bounce(now) {
  const walls = [
    [0, radius, innerWidth - radius],
    [1, camera() + radius, camera() + innerHeight - radius],
  ];
  for (const [axis, min, max] of walls) {
    const side = position[axis] < min ? -1 : position[axis] > max ? 1 : 0;
    if (!side) continue;
    position[axis] = side < 0 ? min : max;
    const impact = Math.abs(velocity[axis]);
    velocity[axis] = impact > 60 ? -velocity[axis] * 0.45 : 0;
    if (height === 0 && impact > 250) {
      const angle = axis ? (side > 0 ? Math.PI / 2 : -Math.PI / 2) : side > 0 ? 0 : Math.PI;
      splash(angle, 2, Math.min(16, Math.round(impact / 60)), 0.3 + impact / 900, now);
    }
  }
}

function land(now) {
  height = 0;
  const impact = -lift;
  squishSpeed += Math.min(impact / 260, 5);
  if (impact > 300) {
    const scale = impact > 450 ? 1 : 0.75;
    splash(0, Math.PI * 2, Math.min(28, Math.round(impact / 35)), 0.4 + impact / 450, now, scale);
  }
  lift = impact * BOUNCE > 120 ? impact * BOUNCE : 0;
  if (lift) height = 0.01;
  const rolling = [-spinning[1] * radius, spinning[0] * radius];
  velocity = velocity.map((v, i) => (5 * v + 2 * rolling[i]) / 7);
}

function hop(power = 1) {
  if (!position || height > 0) return;
  lift = JUMP * power;
  height = 0.01;
  const speed = Math.hypot(...velocity);
  const roll = 1.2 + Math.random() * 0.8;
  const twist = (Math.random() < 0.5 ? -1 : 1) * (speed * 0.6 + lift * 0.4);
  spinning = [(velocity[1] / radius) * roll, (-velocity[0] / radius) * roll, twist / radius];
  wake();
}

function wake() {
  if (frame) return;
  last = performance.now();
  frame = requestAnimationFrame(step);
}

function release(event) {
  if (coarse.matches || performance.now() - letGoAt < 600) return;
  parked = false;
  keyed = event?.detail === 0;
  handle.remove();
  hint.show(keyed ? HINTS.keys() : HINTS.play(), { duration: 6000 });
  if (keyed) gauge.node.focus();
  target = null;
  if (typeof window.DeviceOrientationEvent?.requestPermission === "function") {
    DeviceOrientationEvent.requestPermission()
      .then((state) => state === "granted" && listen())
      .catch(() => {});
  } else {
    listen();
  }
  hop();
}

function follow(event) {
  if (event.pointerType !== "mouse") return;
  glare = [event.clientX, event.clientY];
  if (
    gauge.dragging ||
    event.target.closest?.(".gauge, .settings, .settings-trigger, .corner-button")
  ) {
    wake();
    return;
  }
  if (!parked) target = [event.clientX, event.clientY];
  wake();
}

function twice(event) {
  const now = performance.now();
  const near = lastTap && Math.hypot(event.clientX - lastTap.x, event.clientY - lastTap.y) < 40;
  const double = near && now - lastTap.time < 320;
  lastTap = double ? null : { x: event.clientX, y: event.clientY, time: now };
  return double;
}

function letGo() {
  if (parked) return;
  parked = true;
  letGoAt = performance.now();
  target = null;
  tilt = null;
  glide = 0;
  document.body.append(handle);
  if (keyed) handle.focus();
  keyed = false;
  hint.show(HINTS.start(), { delay: 500, duration: 5000 });
  wake();
}

function jump(event) {
  if (parked || event.pointerType !== "mouse" || event.button !== 0) return;
  if (event.target.closest?.(".settings, .settings-trigger, .corner-button, .gauge")) return;
  if (twice(event)) letGo();
  else {
    charge = performance.now();
    wake();
  }
}

function wobble(dt, now) {
  const k = charging();
  const press = 1 - (1 - k) ** 2;
  const tremor = k >= 1 ? Math.sin(now * 0.09) * 0.006 : 0;
  const goal = charge ? press * 0.17 + tremor : 0;
  const stiff = charge ? 900 : 380;
  const damp = charge ? 60 : 13;
  squishSpeed += (stiff * (goal - squish) - damp * squishSpeed) * dt;
  squish = Math.min(Math.max(squish + squishSpeed * dt, -0.15), 0.26);
  if (Math.abs(squish) < 0.0005 && Math.abs(squishSpeed) < 0.005 && !charge) {
    squish = squishSpeed = 0;
  }
}

function charging() {
  return charge ? Math.min((performance.now() - charge) / CHARGE, 1) : 0;
}

function launch() {
  if (!charge) return;
  const k = charging();
  charge = 0;
  if (!parked && height === 0) {
    hop(0.8 + 0.9 * k);
    squishSpeed = -(2.5 + 2.5 * k);
  }
  wake();
}

function touch(event) {
  if (parked || gauge.dragging) return;
  if (event.type === "touchstart" && event.touches.length === 1) {
    if (event.target.closest?.(".settings, .settings-trigger, .corner-button, .gauge")) return;
    if (twice(event.touches[0])) return letGo();
  }
  const { clientX, clientY } = event.touches[0];
  if (event.type === "touchstart") {
    finger = { x: clientX, y: clientY, steering: !tilt };
    if (tilt) charge = performance.now();
  } else if (finger && !finger.steering) {
    if (Math.hypot(clientX - finger.x, clientY - finger.y) < 12) return;
    finger.steering = true;
    charge = 0;
  }
  if (!finger?.steering) return wake();
  tilt = null;
  target = [clientX, clientY];
  wake();
}

function untouch() {
  const tapped = finger && !finger.steering;
  finger = null;
  if (tapped) launch();
}

function orient({ beta, gamma }) {
  if (parked || finger || beta == null || gamma == null) return;
  level ??= beta;
  const x = Math.sin((gamma * Math.PI) / 180);
  const y = Math.sin(((beta - level) * Math.PI) / 180);
  const turned = ((screen.orientation?.angle ?? 0) * Math.PI) / 180;
  const cos = Math.cos(turned);
  const sin = Math.sin(turned);
  tilt = [x * cos + y * sin, y * cos - x * sin].map((v) => (Math.abs(v) < 0.03 ? 0 : v));
  target = null;
  wake();
}

function listen() {
  addEventListener("deviceorientation", orient);
}

function bottomed() {
  return scrollY + innerHeight >= scrollLimit - 2;
}

function shove(distance) {
  plunge = Math.max(0, plunge + distance);
}

function travel(distance, event) {
  if (!bottomed() || (distance <= 0 && !depth)) return false;
  if (event.cancelable) event.preventDefault();
  rise = distance < 0 ? RISE : 1;
  shove(distance * rise);
  wake();
  return true;
}

function coast(dt) {
  if (!glide) return;
  rise = 1;
  shove(glide * dt);
  glide *= Math.exp(-dt / DRIFT);
  if (Math.abs(glide) < 20 || (glide < 0 && !plunge)) glide = 0;
}

function carry() {
  const now = performance.now();
  const dt = flow ? (now - flow.time) / 1000 : 0;
  const speed = dt > 0 && dt < 0.1 ? flow.speed * 0.2 + ((scrollY - flow.y) / dt) * 0.8 : 0;
  const arrived = bottomed() && flow && !flow.bottomed;
  const carried = arrived ? Math.max(flow.speed, speed) : 0;
  flow = { y: scrollY, time: now, speed, bottomed: bottomed() };
  if (plunge && runout && scrollY <= pageHeight - runout - innerHeight) {
    plunge = 0;
    glide = 0;
    rise = 1;
  }
  const overscroll = overrun() > 0 ? "none" : "";
  if (document.documentElement.style.overscrollBehaviorY !== overscroll)
    document.documentElement.style.overscrollBehaviorY = overscroll;
  if (!arrived || touching || wheeling || carried <= 0 || depth) return;
  glide = carried;
  handed = true;
  wake();
}

function dive(event) {
  const unit = [1, 16, innerHeight][event.deltaMode] ?? 1;
  const distance = event.deltaY * unit;
  if (!travel(distance, event)) return;
  wheeling = true;
  const now = performance.now();
  const gap = wheel ? (now - wheel.time) / 1000 : 1;
  const speed = distance / Math.min(Math.max(gap, 0.016), 0.15);
  wheel = { time: now, speed: gap < 0.15 && wheel ? wheel.speed * 0.5 + speed * 0.5 : speed };
  glide = 0;
  clearTimeout(settle);
  settle = setTimeout(() => {
    glide = wheel.speed * 0.45;
    wheel = null;
    wheeling = false;
    wake();
  }, 90);
}

function drag(event) {
  if (gauge.dragging) return;
  touching = event.type !== "touchend";
  wheeling = false;
  if (event.type === "touchend") {
    glide = swipe && performance.now() - swipe.time < 100 ? fling : 0;
    if (glide) wake();
    return;
  }
  const y = event.touches[0].clientY;
  const time = performance.now();
  if (event.type === "touchstart") {
    glide = 0;
    fling = 0;
  } else if (swipe) {
    const moved = travel(swipe.y - y, event);
    const dt = Math.max(time - swipe.time, 1) / 1000;
    fling = moved ? fling * 0.2 + ((swipe.y - y) / dt) * 0.8 : 0;
  }
  swipe = { y, time };
}

function setGround(color) {
  const root = document.documentElement;
  root.style.setProperty("--color-paper", color);
  ground = readColor(color);
  const light = 0.2126 * ground[0] + 0.7152 * ground[1] + 0.0722 * ground[2];
  root.dataset.ground = light < 0.18 ? "dark" : "light";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", color);
  sphere.invalidate();
  wake();
}

function reset() {
  points = [];
  splashes = [];
  rolling = 0;
  stroke = 0;
  deepest = 0;
  depth = 0;
  depthSpeed = 0;
  plunge = 0;
  glide = 0;
  clearTimeout(settle);
  wheel = null;
  rise = 1;
  fling = 0;
  path = createPath();
  velocity = [0, 0];
  spinning = [0, 0, 0];
  height = 0;
  lift = 0;
  tilt = null;
  target = null;
  parked = true;
  document.body.append(handle);
  lastScroll = camera();
  const [x, y] = home();
  position = [x, y + camera()];
  band = null;
  hint.show(HINTS.start());
  wake();
}

function apply() {
  paint.select(settings.color, settings.custom);
  sphere.invalidate();
  wake();
}

function still() {
  document.documentElement.classList.add("still");
  document.querySelector(".reset-button")?.setAttribute("hidden", "");
  document.body.append(element("div", "ball__still"));
  hint.show(HINTS.still());
}

function start() {
  if (!moving.matches || !sphere || !trail) return still();
  (document.querySelector(".shell") ?? document.body).prepend(marks, trailCanvas);
  document.body.append(gauge.node, shadow, contact, sphereCanvas, handle);
  resize();
  ground = readColor(getComputedStyle(document.body).backgroundColor);
  paint.readTheme();
  sphere.setup();
  trail.setup();
  menu = createMenu({
    settings,
    palettes: PALETTES,
    shuffle: paint.shuffle,
    onChange(next) {
      settings = next;
      apply();
    },
    onGround: setGround,
  });
  menu.reveal(true);
  apply();
  const [x, y] = home();
  position = [x, y + camera()];
  lastScroll = camera();
  drawSphere();
  place();
  gauge.update(0);
  hint.show(HINTS.start(), { delay: 700 });

  handle.addEventListener("click", release);
  document.querySelector(".reset-button")?.addEventListener("click", reset);
  handle.addEventListener("pointerenter", (event) => {
    if (event.pointerType === "mouse" && Math.hypot(...velocity) < 150) hop(0.55);
  });
  addEventListener("pointermove", follow, { passive: true });
  document.documentElement.addEventListener("pointerleave", (event) => {
    glare = null;
    if (event.pointerType === "mouse") letGo();
    wake();
  });
  addEventListener("pointerdown", jump, { passive: true });
  addEventListener("pointerup", (event) => event.pointerType === "mouse" && launch());
  addEventListener("touchend", untouch, { passive: true });
  addEventListener("touchcancel", untouch, { passive: true });
  addEventListener("pointercancel", () => (charge = 0));
  addEventListener("blur", () => (charge = 0));
  addEventListener("touchstart", touch, { passive: true });
  addEventListener("touchmove", touch, { passive: true });
  addEventListener("wheel", dive, { passive: false });
  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "Escape" || parked || document.querySelector(".settings--open")) return;
      letGo();
    },
    true,
  );
  addEventListener("touchstart", drag, { passive: true });
  addEventListener("touchmove", drag, { passive: false });
  addEventListener("touchend", drag, { passive: true });
  addEventListener(
    "scroll",
    () => {
      carry();
      wake();
    },
    { passive: true },
  );
  addEventListener("load", wake);
  document.fonts.ready.then(() => {
    resize();
    wake();
  });
  new ResizeObserver(() => {
    resize();
    wake();
  }).observe(document.body);
  addEventListener("resize", () => {
    resize();
    if (parked && height === 0) {
      const [x, y] = home();
      position = [x, y + camera()];
      velocity = [0, 0];
    }
    wake();
  });
  sphereCanvas.addEventListener("webglcontextlost", (event) => event.preventDefault());
  sphereCanvas.addEventListener("webglcontextrestored", () => {
    sphere.setup();
    wake();
  });
  trailCanvas.addEventListener("webglcontextlost", (event) => event.preventDefault());
  trailCanvas.addEventListener("webglcontextrestored", () => {
    trail.setup();
    wake();
  });
  wake();
}

start();

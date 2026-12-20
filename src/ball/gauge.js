export const PIXELS_PER_METER = 100;
const TICK = 10;

function format(meters) {
  if (meters < 1000) return `${Math.floor(meters)} m`;
  return `${(meters / 1000).toFixed(meters < 10000 ? 2 : 1)} km`;
}

export function createGauge({ onDrag, every = 100 } = {}) {
  const node = document.createElement("div");
  node.className = "gauge";
  node.tabIndex = 0;
  node.setAttribute("role", "spinbutton");
  node.setAttribute("aria-label", "Distance run");
  node.setAttribute("aria-valuemin", "0");
  node.setAttribute("aria-valuenow", "0");
  node.setAttribute("aria-valuetext", "0 m");
  const ruler = document.createElement("div");
  ruler.className = "gauge__ruler";
  const value = document.createElement("span");
  value.className = "gauge__value";
  value.setAttribute("aria-hidden", "true");
  const mark = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  mark.setAttribute("class", "gauge__mark");
  mark.setAttribute("viewBox", "0 -4 28 8");
  mark.setAttribute("preserveAspectRatio", "none");
  mark.innerHTML =
    '<path pathLength="1" d="M1 0.4 C7 -0.8 13 1 19 -0.2 S25 0.6 27 0"/>' +
    '<path pathLength="1" class="gauge__echo" d="M2 1.2 C8 0.2 14 1.6 20 0.6 S25 1.2 26.5 0.9"/>';
  ruler.append(mark);
  node.append(ruler, value);
  let span = 0;
  new ResizeObserver(() => (span = ruler.clientHeight)).observe(ruler);
  let side = 0;
  let goalSeen = null;
  let shown = "";
  let spoken = 0;
  let grab = null;

  node.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    grab = event.clientY;
    node.setPointerCapture(event.pointerId);
    node.classList.add("gauge--dragging");
  });
  node.addEventListener("pointermove", (event) => {
    if (grab === null) return;
    const moved = event.clientY - grab;
    grab = event.clientY;
    onDrag?.((-moved * PIXELS_PER_METER) / TICK);
  });
  const release = () => {
    grab = null;
    node.classList.remove("gauge--dragging");
  };
  node.addEventListener("pointerup", release);
  const STEPS = {
    ArrowUp: 1,
    ArrowRight: 1,
    ArrowDown: -1,
    ArrowLeft: -1,
    PageUp: 10,
    PageDown: -10,
  };
  node.addEventListener("keydown", (event) => {
    const meters = event.key === "Home" ? -Infinity : STEPS[event.key];
    if (meters === undefined) return;
    event.preventDefault();
    onDrag?.(meters === -Infinity ? -Number.MAX_SAFE_INTEGER : meters * PIXELS_PER_METER);
  });
  node.addEventListener("pointercancel", release);

  return {
    node,
    get dragging() {
      return grab !== null;
    },
    update(run) {
      const meters = run / PIXELS_PER_METER;
      const cycle = TICK * 10;
      const shift = (((span / 2 - meters * TICK) % cycle) + cycle) % cycle;
      ruler.style.setProperty("--offset", `${shift - 0.5}px`);
      const goal = Math.round(meters / every) * every;
      const gap = (goal - meters) * TICK;
      const inside = goal > 0 && Math.abs(gap) < span / 2 - 2;
      mark.style.translate = `0 ${gap}px`;
      mark.classList.toggle("gauge__mark--shown", inside);
      const now = gap > 0 ? 1 : -1;
      if (inside && goal === goalSeen && side && now !== side) {
        mark.classList.remove("gauge__mark--hit");
        void mark.getBoundingClientRect();
        mark.classList.add("gauge__mark--hit");
      }
      side = inside ? now : 0;
      goalSeen = goal;
      const text = format(meters);
      if (text !== shown) value.textContent = shown = text;
      const whole = Math.floor(meters);
      if (whole !== spoken) {
        spoken = whole;
        node.setAttribute("aria-valuenow", String(whole));
        node.setAttribute("aria-valuetext", `${whole} m`);
      }
    },
  };
}

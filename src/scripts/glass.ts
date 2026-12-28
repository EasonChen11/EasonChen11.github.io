/*
 * Pointer light, glass edge refraction and the nav selection.
 *
 * The edge-bend curve, displacement-map encoding and selection motion are adapted
 * from Liquid Glass (MIT, Copyright (c) 2026 Zaki Sheriff):
 * https://github.com/zakisheriff/Liquid-Glass (commit 0b01526)
 * Full license text: public/THIRD_PARTY_NOTICES.txt
 */

const root = document.documentElement;
const calm = matchMedia("(prefers-reduced-motion: reduce)");

/* Only Chromium runs an SVG filter inside backdrop-filter. Other browsers keep the
   plain blur and the lit rim. */
const chromium =
  /Chrom(e|ium)\/|Edg\//.test(navigator.userAgent) &&
  !/CriOS|FxiOS|EdgiOS/.test(navigator.userAgent);

/* ---------- Pointer light ----------
   The light eases after the pointer. Glass and grids it reaches get its position in
   their own coordinates; writing it to the others would repaint them for nothing.
   The loop stops once the light has caught up or the pointer has left. */
const REACH = 300;
const light = document.getElementById("page-light")!;
const lit = [...document.querySelectorAll<HTMLElement>(".glass, .line-grid")];
const reached = new Set<HTMLElement>();
let target = { x: 0, y: 0 };
let at: { x: number; y: number } | undefined;
let lightFrame = 0;

function moveLight() {
  lightFrame = 0;
  if (!at) return;
  const share = calm.matches ? 1 : 0.16;
  at.x += (target.x - at.x) * share;
  at.y += (target.y - at.y) * share;
  if (Math.hypot(target.x - at.x, target.y - at.y) < 0.5) at = { ...target };
  const boxes = lit.map((node) => node.getBoundingClientRect());
  light.style.setProperty("--x", `${at.x}px`);
  light.style.setProperty("--y", `${at.y}px`);
  for (const [i, node] of lit.entries()) {
    const { left, right, top, bottom } = boxes[i];
    const near = at.x > left - REACH && at.x < right + REACH && at.y > top - REACH && at.y < bottom + REACH;
    /* One write after the light has left takes it off the element. */
    if (!near && !reached.delete(node)) continue;
    if (near) reached.add(node);
    node.style.setProperty("--lx", `${at.x - left}px`);
    node.style.setProperty("--ly", `${at.y - top}px`);
  }
  if (at.x !== target.x || at.y !== target.y) wakeLight();
}
function wakeLight() {
  if (at && root.classList.contains("lit-on")) lightFrame ||= requestAnimationFrame(moveLight);
}
addEventListener(
  "pointermove",
  (event) => {
    if (event.pointerType === "touch") return;
    target = { x: event.clientX, y: event.clientY };
    at ??= { ...target };
    root.classList.add("lit-on");
    wakeLight();
  },
  { passive: true },
);
addEventListener("scroll", wakeLight, { passive: true });
addEventListener("resize", wakeLight);
root.addEventListener("pointerleave", () => {
  root.classList.remove("lit-on");
  cancelAnimationFrame(lightFrame);
  lightFrame = 0;
});

/* ---------- Edge refraction ---------- */
/* global.css turns the glass solid for these visitors, so there is no edge to bake. */
const solid = matchMedia("(prefers-reduced-transparency: reduce), (prefers-contrast: more)");

function svg(name: string, attrs: Record<string, string | number>) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", name);
  setAttrs(node, attrs);
  return node;
}
function setAttrs(node: Element, attrs: Record<string, string | number>) {
  for (const key in attrs) node.setAttribute(key, String(attrs[key]));
}

const filters = svg("svg", { width: 0, height: 0, "aria-hidden": "true" });
filters.style.position = "absolute";
document.body.append(filters);

function addFilter(id: string, width: number, height: number, ...steps: Element[]) {
  const filter = svg("filter", {
    id, width, height, x: 0, y: 0,
    filterUnits: "userSpaceOnUse",
    "color-interpolation-filters": "sRGB",
  });
  filter.append(...steps);
  document.getElementById(id)?.remove();
  filters.append(filter);
  return filter;
}
const displace = (scale: number) =>
  svg("feDisplacementMap", { in: "SourceGraphic", in2: "map", scale, xChannelSelector: "R", yChannelSelector: "G" });

/** How strongly the edge pulls light inward, 1 at the rim to 0 at the end of the bevel. */
const pullAt = (depth: number, bevel: number) =>
  depth < 0 || depth >= bevel ? 0 : 1 - Math.sqrt(1 - (1 - depth / bevel) ** 2);

function toUrl(image: ImageData) {
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  canvas.getContext("2d")!.putImageData(image, 0, 0);
  return canvas.toDataURL();
}

/** Gives one glass element its lit edge and, in Chromium, a filter that bends the page.
    bevel: width of the curved edge; depth: bend at the very edge; ring: width of the lit edge (px). */
function bend(host: HTMLElement, id: string, bevel: number, depth: number, ring: number) {
  const width = host.offsetWidth;
  const height = host.offsetHeight;
  if (!width || !height) return;
  const radius = Math.min(parseFloat(getComputedStyle(host).borderTopLeftRadius), width / 2, height / 2);
  const mask = new ImageData(width, height);
  const map = chromium ? new ImageData(width, height) : undefined;
  /* No bend: the value of every pixel inside the curved edge. */
  if (map) new Uint32Array(map.data.buffer).fill(new Uint32Array(new Uint8Array([128, 128, 0, 255]).buffer)[0]);
  const reach = Math.max(bevel, ring);
  for (let y = 0, i = 0; y < height; y++) {
    for (let x = 0; x < width; x++, i += 4) {
      const px = x + 0.5 - width / 2;
      const py = y + 0.5 - height / 2;
      const qx = Math.abs(px) - (width / 2 - radius);
      const qy = Math.abs(py) - (height / 2 - radius);
      const ox = Math.max(qx, 0);
      const oy = Math.max(qy, 0);
      const length = Math.hypot(ox, oy);
      const inside = radius - length - Math.min(Math.max(qx, qy), 0);
      if (inside >= reach) continue;
      mask.data[i + 3] = 255 * Math.max(0, 1 - Math.max(inside, 0) / ring) ** 1.6;
      if (!map) continue;
      const pull = pullAt(inside, bevel) * 127;
      map.data[i] = 128 - Math.sign(px) * (length ? ox / length : Number(qx > qy)) * pull;
      map.data[i + 1] = 128 - Math.sign(py) * (length ? oy / length : Number(qx <= qy)) * pull;
    }
  }

  let edge = host.querySelector<HTMLElement>(":scope > .glass-edge");
  if (!edge) {
    edge = document.createElement("i");
    edge.className = "glass-edge";
    edge.setAttribute("aria-hidden", "true");
    host.prepend(edge);
  }
  edge.style.setProperty("--ring", `url(${toUrl(mask)})`);
  if (!map) return;

  addFilter(
    id, width, height,
    svg("feImage", { href: toUrl(map), x: 0, y: 0, width, height, preserveAspectRatio: "none", result: "map" }),
    displace(depth * 2),
  );
  host.style.setProperty("--bend", `url(#${id})`);
}

const nav = document.getElementById("nav")!;
const panes = [...document.querySelectorAll<HTMLElement>(".glass:not(.lens)")];
const stale = new Set<Element>(panes);
let resized: ReturnType<typeof setTimeout>;
function bakeStale() {
  clearTimeout(resized);
  resized = setTimeout(() => {
    if (solid.matches) return;
    for (const [i, pane] of panes.entries()) {
      if (!stale.delete(pane)) continue;
      if (pane === nav) bend(pane, `bend-${i}`, 18, 26, 9);
      else bend(pane, `bend-${i}`, 34, 130, 22);
    }
  }, 120);
}
const paneSizes = new ResizeObserver((entries) => {
  for (const { target } of entries) stale.add(target);
  bakeStale();
});
for (const pane of panes) paneSizes.observe(pane);
solid.addEventListener("change", bakeStale);

/** Filter for the nav lens. The lens changes width as it moves, so its map is two fixed
    round caps and a middle that stretches between them. Returns a function that fits it. */
function lensFilter(height: number, bevel: number) {
  const radius = height / 2;
  const cap = Math.ceil(radius) + 2;
  const full = cap * 2 + 4;
  const slice = (from: number, width: number, result: string) => {
    const image = new ImageData(width, height);
    for (let y = 0, i = 0; y < height; y++) {
      for (let x = 0; x < width; x++, i += 4) {
        const px = from + x + 0.5 - full / 2;
        const py = y + 0.5 - radius;
        const ox = Math.max(Math.abs(px) - (full / 2 - radius), 0);
        const length = Math.hypot(ox, py) || 1;
        const pull = pullAt(radius - length, bevel) * 127;
        image.data[i] = 128 - ((Math.sign(px) * ox) / length) * pull;
        image.data[i + 1] = 128 - (py / length) * pull;
        image.data[i + 3] = 255;
      }
    }
    return svg("feImage", { href: toUrl(image), result, width, height, x: 0, y: 0, preserveAspectRatio: "none" });
  };
  const middle = slice(cap, 4, "middle");
  const left = slice(0, cap, "left");
  const right = slice(full - cap, cap, "right");
  const map = svg("feMerge", { result: "map" });
  map.append(...["middle", "left", "right"].map((name) => svg("feMergeNode", { in: name })));
  const shift = displace(0);
  const filter = addFilter("bend-lens", full, height, middle, left, right, map, shift);
  return (width: number, height: number, depth: number) => {
    setAttrs(filter, { width, height });
    setAttrs(middle, { x: cap - 1, width: Math.max(1, width - 2 * cap + 2), height });
    setAttrs(left, { height });
    setAttrs(right, { x: width - cap, height });
    setAttrs(shift, { scale: depth * 2 });
  };
}

/* ---------- Nav selection ----------
   The lens rises into clear glass, glides, stays up for at least HANG ms and until it
   is within 16px of its place, then settles. */
type Bounce = [seconds: number, damping: number];
const RISE: Bounce = [0.25, 1];
const SLIDE: Bounce = [0.4, 0.85];
const HANG = 220;
const GROW = 16;

const links = [...nav.querySelectorAll("a")];
const sections = links.map((link) => document.querySelector(link.hash)!);
const spring = () => ({ value: 0, target: 0, speed: 0 });
const center = spring();
const width = spring();
const lift = spring();
type Slot = { center: number; width: number; y: number };
let slots: Slot[] = [];
let aimed: Slot | undefined;
let slotHeight = 0;
let selected = -1;
let held = false;
let liftedAt = 0;
let pace = 0;
let surge = 0;
let lensFrame = 0;
let lastTime = 0;
let fitLens: ReturnType<typeof lensFilter> | undefined;
let lensShape = "";

/** Exact step of a damped spring. */
function step(s: ReturnType<typeof spring>, [seconds, damping]: Bounce, dt: number) {
  const k = (2 * Math.PI) / seconds;
  const x = s.value - s.target;
  const decay = Math.exp(-damping * k * dt);
  if (damping >= 1) {
    const b = s.speed + k * x;
    s.value = s.target + decay * (x + b * dt);
    s.speed = decay * (s.speed - k * b * dt);
  } else {
    const w = k * Math.sqrt(1 - damping * damping);
    const b = (s.speed + damping * k * x) / w;
    const cos = Math.cos(w * dt);
    const sin = Math.sin(w * dt);
    s.value = s.target + decay * (x * cos + b * sin);
    s.speed = decay * ((b * w - damping * k * x) * cos - (x * w + damping * k * b) * sin);
  }
  if (Math.abs(s.value - s.target) < 0.002 && Math.abs(s.speed) < 0.02) {
    s.value = s.target;
    s.speed = 0;
  }
}

function drawLens() {
  /* Speeding up stretches the lens along its path, braking presses it together. */
  const stretch = Math.max(-0.2, Math.min(0.2, surge * 1e-5));
  const w = (width.value + GROW * lift.value) * (1 + stretch);
  const h = (slotHeight + GROW * lift.value) * (1 - stretch / 2);
  nav.style.setProperty("--lens-x", `${center.value - w / 2}px`);
  nav.style.setProperty("--lens-w", `${w}px`);
  nav.style.setProperty("--lens-h", `${h}px`);
  nav.style.setProperty("--lift", String(Math.max(0, Math.min(1, lift.value))));
  fitLens?.(w, h, 5 + 6 * lift.value);
}

function tick(time: number) {
  lensFrame = 0;
  const dt = Math.max(0, Math.min(0.064, (time - lastTime) / 1000));
  lastTime = time;
  if (lift.target && !held && time - liftedAt > HANG && Math.abs(center.value - center.target) < 16) {
    lift.target = 0;
  }
  step(center, SLIDE, dt);
  step(width, SLIDE, dt);
  step(lift, RISE, dt);
  if (dt) {
    const before = pace;
    pace += (Math.abs(center.speed) - pace) * (1 - Math.exp(-dt / 0.035));
    surge += ((pace - before) / dt - surge) * (1 - Math.exp(-dt / 0.03));
  }
  const still = [center, width, lift].every((s) => s.value === s.target && !s.speed);
  if (still && pace < 1) pace = surge = 0;
  drawLens();
  /* While a press is held the lens can rest raised; the release wakes it. */
  if (!still || pace || (lift.target && !held)) wakeLens();
}
function wakeLens() {
  if (lensFrame) return;
  const now = performance.now();
  if (now - lastTime > 100) lastTime = now;
  lensFrame = requestAnimationFrame(tick);
}

function aim(index: number, jump = false) {
  const slot = slots[index];
  if (aimed === slot && !held && !jump) return;
  aimed = slot;
  center.target = slot.center;
  width.target = slot.width;
  nav.style.setProperty("--lens-y", `${slot.y}px`);
  if (jump || calm.matches) {
    for (const s of [center, width]) {
      s.value = s.target;
      s.speed = 0;
    }
    lift.value = lift.target = lift.speed = pace = surge = 0;
    drawLens();
    return;
  }
  lift.target = 1;
  liftedAt = performance.now();
  wakeLens();
}

function select(index: number) {
  if (index === selected) return;
  selected = index;
  for (const [i, link] of links.entries()) {
    if (i === index) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
  if (slots.length && !held) aim(index);
}

function measureNav() {
  slotHeight = links[0].offsetHeight;
  if (!slotHeight) return;
  const box = nav.getBoundingClientRect();
  slots = links.map((link) => {
    const rect = link.getBoundingClientRect();
    return { center: rect.left - box.left + rect.width / 2, width: rect.width, y: rect.top - box.top + rect.height / 2 };
  });
  if (chromium && !solid.matches) {
    /* Keep the curved edge clear of the resting label. */
    const range = document.createRange();
    const room = links.map((link) => {
      range.selectNodeContents(link);
      return (link.offsetWidth - range.getBoundingClientRect().width) / 2;
    });
    const bevel = Math.max(3, Math.min(14, ...room));
    const shape = `${slotHeight} ${bevel}`;
    if (shape !== lensShape) fitLens = lensFilter(slotHeight, bevel);
    lensShape = shape;
    nav.style.setProperty("--lens-bend", "url(#bend-lens)");
  }
  /* Links land lower when enlarged text gives the nav more rows. */
  root.style.setProperty("--nav-extra", `${slots[slots.length - 1].y - slots[0].y}px`);
  nav.classList.add("ready");
  aim(selected, true);
}

/** The section on show: the last one whose top has passed 40% of the window. */
function currentSection() {
  if (scrollY && innerHeight + scrollY >= root.scrollHeight - 2) return links.length - 1;
  return Math.max(
    0,
    sections.findLastIndex((section) => section.getBoundingClientRect().top <= innerHeight * 0.4),
  );
}

/* A clicked choice stands through the smooth scroll it starts. The next scroll after
   that hands control back to the page position. */
let choice: "none" | "moving" | "settled" = "none";
let settling: ReturnType<typeof setTimeout>;
function settleIn(ms: number) {
  clearTimeout(settling);
  settling = setTimeout(() => {
    if (choice === "moving") choice = "settled";
  }, ms);
}
addEventListener(
  "scroll",
  () => {
    if (choice === "moving") return settleIn(160);
    choice = "none";
    select(currentSection());
  },
  { passive: true },
);
for (const type of ["wheel", "touchmove"]) {
  addEventListener(type, () => (choice = "none"), { passive: true });
}
addEventListener("keydown", (event) => {
  if (/^(Arrow|Page|Home|End| )/.test(event.key)) choice = "none";
});
for (const [i, link] of links.entries()) {
  link.addEventListener("click", () => {
    choice = "moving";
    settleIn(500);
    held = false;
    select(i);
  });
  link.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    held = !calm.matches;
    aim(i);
  });
}
/* Leaving the window can swallow the release, so blur counts as one. */
for (const type of ["pointerup", "pointercancel", "blur"]) {
  addEventListener(type, () => {
    if (!held) return;
    /* A click, if there is one, has already chosen by the time this runs. */
    setTimeout(() => {
      held = false;
      if (aimed !== slots[selected]) aim(selected);
      wakeLens();
    });
  });
}

select(currentSection());
measureNav();
new ResizeObserver(measureNav).observe(nav);
solid.addEventListener("change", measureNav);
document.fonts.ready.then(measureNav);

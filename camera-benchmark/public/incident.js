// Zone call-outs: a count ring, the count over its capacity and one state word for the tills,
// the walkway and the entrance, each tied by a thin line to its place on the floor.
// Pressing one glides the view to that zone; pressing it again returns to the whole floor.
import { zoneReadings, STATE_WORD } from "./model.js";
import { glyph } from "./plan.js";

const page = document.body;
const stage = document.getElementById("stage");
const world = document.getElementById("world");
const frame = document.getElementById("frame");
const floor = document.getElementById("fallback");
const ui = document.getElementById("floor-ui");
const leaders = document.getElementById("leaders");
const waiting = document.getElementById("waiting");
const rail = document.getElementById("rail");
const narrow = window.matchMedia("(max-width: 720px)");
const still = window.matchMedia("(prefers-reduced-motion: reduce)");
const names = { checkout: "tills", passage: "walkway", entrance: "entrance" };
const DASH = "–";
const R = 16, LAP = 2 * Math.PI * R;
// Where each call-out stands relative to its point on the floor, in tenths of the free rectangle's short side.
const reach = {
  wide: { checkout: [1.2, -3.7], passage: [1.1, 2.6], entrance: [-2.9, 1.9] },
  narrow: { checkout: [1.5, -2.7], passage: [1.2, 2.4], entrance: [-1.9, -2.1] },
  // The drawn plan is flat and smaller, so its call-outs stand clear above and below it.
  widePlan: { checkout: [1.8, -3.3], passage: [1.2, 2.7], entrance: [-1.2, 2.6] },
  narrowPlan: { checkout: [1.3, -2.7], passage: [1.9, 3.1], entrance: [-.2, -3.4] }
};

const tags = Object.fromEntries([...document.querySelectorAll(".tag")].map(tag => {
  const zone = tag.dataset.zone;
  tag.innerHTML = `<span class="tag__ring"><svg viewBox="0 0 44 44" aria-hidden="true" focusable="false"><g transform="rotate(-90 22 22)" fill="none"><circle class="tag__track" cx="22" cy="22" r="${R}" stroke="#DDE1E6" stroke-width="4.5"/><circle class="tag__arc" cx="22" cy="22" r="${R}" stroke="var(--state)" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="0 ${LAP}"/></g></svg><span class="tag__glyph"></span></span><span class="tag__text"><span class="tag__count of-num"></span><span class="tag__cap"></span><span class="tag__word"></span></span>`;
  const line = document.createElementNS("http://www.w3.org/2000/svg", "g");
  line.innerHTML = '<path></path><circle r="4.5"></circle>';
  leaders.append(line);
  tag.addEventListener("click", () => rail.querySelector('[data-view="' + zone + '"]')?.click());
  return [zone, { tag, line, shown: null, kind: null, ticking: 0 }];
}));

function readings() {
  if (page.dataset.stale === "true") return null;
  const count = Number(waiting.textContent);
  return Number.isFinite(count) ? zoneReadings(count) : null;
}

// Numbers tick, they do not jump.
function tick(entry, target) {
  const label = entry.tag.querySelector(".tag__count");
  clearInterval(entry.ticking);
  if (target === null) { entry.shown = null; label.textContent = DASH; return; }
  if (entry.shown === null || still.matches) { entry.shown = target; label.textContent = String(target); return; }
  entry.ticking = setInterval(() => {
    if (entry.shown === target) { clearInterval(entry.ticking); return; }
    entry.shown += entry.shown < target ? 1 : -1;
    label.textContent = String(entry.shown);
  }, 70);
}

function describe() {
  const all = readings();
  for (const [zone, entry] of Object.entries(tags)) {
    const { tag, line } = entry;
    const reading = all ? all[zone] : null;
    const kind = reading ? reading.state : "uncertain";
    const pressed = rail.querySelector('[data-view="' + zone + '"]')?.getAttribute("aria-pressed") === "true";
    if (kind !== entry.kind) {
      entry.kind = kind;
      tag.className = "tag is-" + kind;
      line.setAttribute("class", "is-" + kind);
      tag.querySelector(".tag__glyph").innerHTML = glyph(kind);
      tag.querySelector(".tag__word").textContent = STATE_WORD[kind];
      tag.querySelector(".tag__track").setAttribute("stroke", reading ? "#DDE1E6" : "url(#of-hatch)");
    }
    tick(entry, reading ? reading.count : null);
    tag.querySelector(".tag__cap").textContent = zone === "checkout" && reading ? "/" + reading.capacity : "";
    tag.querySelector(".tag__arc").setAttribute("stroke-dasharray", (reading ? LAP * Math.min(1, reading.count / reading.capacity) : 0) + " " + LAP);
    tag.setAttribute("aria-pressed", String(pressed));
    tag.setAttribute("aria-label", pressed ? "Return to the floor overview" : reading ? `Inspect ${names[zone]}, ${reading.count} waiting, ${STATE_WORD[kind]}` : `Inspect ${names[zone]}, reading unknown, ${STATE_WORD[kind]}`);
  }
}

// On the drawn plan the anchors are invisible points inside the SVG.
function planPoint(zone) {
  const anchor = floor.querySelector('svg [data-plan-anchor="' + zone + '"]');
  const matrix = anchor?.getScreenCTM();
  if (!matrix) return null;
  const point = new DOMPoint(anchor.cx.baseVal.value, anchor.cy.baseVal.value).matrixTransform(matrix);
  const bounds = ui.getBoundingClientRect();
  return { x: point.x - bounds.left, y: point.y - bounds.top };
}

let projected = null;
function place() {
  describe();
  const bounds = ui.getBoundingClientRect();
  const free = frame.getBoundingClientRect();
  const safe = { left: free.left - bounds.left + 4, top: free.top - bounds.top + 4, right: free.right - bounds.left - 4, bottom: free.bottom - bounds.top - 4 };
  const onModel = page.dataset.render === "ready" && !page.classList.contains("drawing");
  const unit = Math.min(free.width, free.height) / 10;
  const offsets = reach[(narrow.matches ? "narrow" : "wide") + (onModel ? "" : "Plan")];
  // The rail's tools stand in the free rectangle's top right corner on a phone.
  const tools = narrow.matches ? rail.getBoundingClientRect() : null;
  const placed = [];
  for (const [zone, { tag, line }] of Object.entries(tags)) {
    const spot = onModel ? projected?.[zone] : planPoint(zone);
    const visible = spot && Number.isFinite(spot.x) && spot.x > safe.left && spot.x < safe.right && spot.y > safe.top && spot.y < safe.bottom;
    tag.hidden = !visible;
    line.style.display = visible ? "" : "none";
    if (!visible) continue;
    const w = tag.offsetWidth, h = tag.offsetHeight;
    const limitRight = tools && spot.y + offsets[zone][1] * unit - h / 2 < tools.bottom - bounds.top + 6 ? tools.left - bounds.left - 6 : safe.right;
    let x = Math.max(safe.left, Math.min(limitRight - w, spot.x + offsets[zone][0] * unit - w / 2));
    let y = Math.max(safe.top, Math.min(safe.bottom - h, spot.y + offsets[zone][1] * unit - h / 2));
    // Two call-outs never share a place: the later one steps clear of the earlier.
    for (const other of placed) {
      if (x < other.x + other.w + 8 && x + w + 8 > other.x && y < other.y + other.h + 8 && y + h + 8 > other.y) {
        y = y + h / 2 < other.y + other.h / 2 ? other.y - h - 8 : other.y + other.h + 8;
        y = Math.max(safe.top, Math.min(safe.bottom - h, y));
      }
    }
    placed.push({ x, y, w, h });
    tag.style.translate = Math.round(x) + "px " + Math.round(y) + "px";
    // The line leaves the pill at the point nearest the floor mark.
    const r = h / 2;
    const cx = Math.max(x + r, Math.min(x + w - r, spot.x)), cy = y + r;
    const gap = Math.hypot(spot.x - cx, spot.y - cy) || 1;
    const ex = cx + (spot.x - cx) / gap * r, ey = cy + (spot.y - cy) / gap * r;
    const inside = gap <= r + 6;
    line.querySelector("path").setAttribute("d", inside ? "" : `M${ex.toFixed(1)} ${ey.toFixed(1)}L${spot.x.toFixed(1)} ${spot.y.toFixed(1)}`);
    line.querySelector("circle").setAttribute("cx", spot.x.toFixed(1));
    line.querySelector("circle").setAttribute("cy", spot.y.toFixed(1));
    line.querySelector("circle").style.display = inside ? "none" : "";
  }
}

let queued = 0;
function schedule() {
  if (!queued) queued = requestAnimationFrame(() => { queued = 0; place(); });
}
world.addEventListener("floorprojection", event => { projected = event.detail; schedule(); });
world.addEventListener("floorhover", event => {
  for (const [zone, { tag }] of Object.entries(tags)) tag.classList.toggle("is-hover", zone === event.detail.zone);
});
floor.addEventListener("transitionend", schedule);
narrow.addEventListener("change", schedule);
new ResizeObserver(schedule).observe(frame);
new ResizeObserver(schedule).observe(stage);
new MutationObserver(schedule).observe(page, { attributes: true, attributeFilter: ["data-stale", "data-render", "data-stage", "class"] });
new MutationObserver(schedule).observe(stage, { attributes: true, attributeFilter: ["class"] });
new MutationObserver(schedule).observe(waiting, { childList: true, subtree: true, characterData: true });
new MutationObserver(schedule).observe(rail, { attributes: true, subtree: true, attributeFilter: ["aria-pressed"] });
new MutationObserver(schedule).observe(floor, { childList: true });
schedule();

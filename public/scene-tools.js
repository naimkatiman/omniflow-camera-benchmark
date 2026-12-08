// The rail's three tools (floor plan, close-up, expanded view) and the shift card.
const page = document.body;
const stage = document.getElementById("stage");
const world = document.getElementById("world");
const frame = document.getElementById("frame");
const theatre = document.getElementById("theatre");
const drawing = document.getElementById("drawing");
const lens = document.getElementById("lens");
const bar = document.querySelector("header.of-topbar");
theatre.hidden = false;
lens.hidden = false;

function name(button, label, tip) {
  button.setAttribute("aria-label", label);
  button.dataset.tip = tip;
}

// Expanded view: the floor alone with its call-outs and the decision as one bar.
function setTheatre(active) {
  page.classList.toggle("theatre", active);
  theatre.setAttribute("aria-pressed", String(active));
  name(theatre, active ? "Close expanded floor view" : "Expand floor view", active ? "Close" : "Expand");
  bar.inert = active;
  if (!active) theatre.focus({ preventScroll: true });
  window.dispatchEvent(new Event("resize"));
}
theatre.addEventListener("click", () => {
  if (page.classList.contains("theatre")) {
    setTheatre(false);
    if (document.fullscreenElement === stage) document.exitFullscreen().catch(() => {});
  } else {
    setTheatre(true);
    if (stage.requestFullscreen) stage.requestFullscreen().catch(() => {});
  }
});
document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement && page.classList.contains("theatre")) setTheatre(false);
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && page.classList.contains("theatre")) setTheatre(false);
});

// Plan view: the drawn plan in place of the model. Without the model there is nothing to switch from.
function updateDrawing() {
  const supportsModel = page.dataset.render === "ready";
  drawing.hidden = !supportsModel;
  if (!supportsModel) page.classList.remove("drawing");
  const active = page.classList.contains("drawing");
  drawing.setAttribute("aria-pressed", String(active));
  name(drawing, active ? "Return to 3D model" : "Show floor plan", active ? "3D model" : "Floor plan");
}
drawing.addEventListener("click", () => {
  page.classList.toggle("drawing");
  updateDrawing();
});
new MutationObserver(updateDrawing).observe(page, { attributes: true, attributeFilter: ["data-render"] });
updateDrawing();

// Close-up: 1.6 times about the pointer. The model re-renders at full sharpness; the plan is scaled as a vector.
const CLOSE = 1.6;
let focusX = 50, focusY = 50;
function onModel() {
  return page.dataset.render === "ready" && !page.classList.contains("drawing");
}
function positionLens(x, y) {
  focusX = Math.max(0, Math.min(100, x));
  focusY = Math.max(0, Math.min(100, y));
  frame.style.setProperty("--focus-x", focusX + "%");
  frame.style.setProperty("--focus-y", focusY + "%");
  world.dispatchEvent(new CustomEvent("floorlens", { detail: { k: CLOSE, fx: focusX / 100, fy: focusY / 100 } }));
}
function setLens(active, silent) {
  stage.classList.toggle("inspection", active);
  lens.setAttribute("aria-pressed", String(active));
  name(lens, active ? "Show full floor" : "Inspect floor close-up", active ? "Full floor" : "Close-up");
  if (silent) return;
  if (active) positionLens(50, 50);
  else world.dispatchEvent(new CustomEvent("floorlens", { detail: { k: 1, fx: .5, fy: .5 } }));
}
lens.addEventListener("click", () => setLens(!stage.classList.contains("inspection")));
stage.addEventListener("pointermove", event => {
  if (!stage.classList.contains("inspection") || event.buttons || event.target.closest("button, a, input, .of-card")) return;
  const rect = (onModel() ? world : frame).getBoundingClientRect();
  positionLens(100 * (event.clientX - rect.left) / rect.width, 100 * (event.clientY - rect.top) / rect.height);
});
lens.addEventListener("keydown", event => {
  if (!stage.classList.contains("inspection")) return;
  const shifts = { ArrowUp: [0, -10], ArrowDown: [0, 10], ArrowLeft: [-10, 0], ArrowRight: [10, 0] };
  if (event.key === "Escape") { setLens(false); event.stopPropagation(); return; }
  const shift = shifts[event.key];
  if (shift) { event.preventDefault(); positionLens(focusX + shift[0], focusY + shift[1]); }
});
// The wheel and a pinch zoom the model too; the button follows them.
world.addEventListener("floorzoom", event => setLens(event.detail.k > 1.02, true));

// Shift card: the plan, the numbers and the outcome as one picture, in the page's own look.
const saveCard = document.getElementById("save-card");
const saveWord = document.getElementById("save-word");
function updateSave() {
  saveCard.hidden = page.dataset.stage !== "2" || page.dataset.stale === "true";
}
new MutationObserver(updateSave).observe(page, { attributes: true, attributeFilter: ["data-stage", "data-stale"] });
updateSave();

const FACE = '"Plus Jakarta Sans Variable", "Plus Jakarta Sans", system-ui, sans-serif';
function rounded(brush, x, y, w, h, r) {
  brush.beginPath();
  brush.roundRect(x, y, w, h, r);
}
async function exportCard() {
  const floor = document.querySelector("#fallback svg");
  if (!floor) throw new Error("Floor unavailable");
  const source = floor.cloneNode(true);
  source.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  source.setAttribute("viewBox", "0 0 440 252");
  source.setAttribute("width", "880"); source.setAttribute("height", "504");
  const raw = new Blob([new XMLSerializer().serializeToString(source)], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(raw);
  try {
    const picture = new Image();
    picture.src = url;
    await picture.decode();
    await Promise.all(["500 20px ", "600 20px ", "700 20px "].map(weight => document.fonts.load(weight + FACE))).catch(() => {});
    const output = document.createElement("canvas");
    output.width = 1440; output.height = 900;
    const brush = output.getContext("2d");
    const text = id => document.getElementById(id).textContent.trim();
    brush.fillStyle = "#F4F5F7"; brush.fillRect(0, 0, 1440, 900);
    // Brand card, as in the top bar.
    brush.shadowColor = "rgba(20,23,28,.14)"; brush.shadowBlur = 32; brush.shadowOffsetY = 12;
    brush.fillStyle = "#FFFFFF"; rounded(brush, 48, 48, 528, 72, 24); brush.fill();
    rounded(brush, 48, 168, 880, 580, 24); brush.fill();
    rounded(brush, 952, 168, 440, 580, 24); brush.fill();
    rounded(brush, 48, 772, 1344, 80, 24); brush.fill();
    brush.shadowColor = "transparent"; brush.shadowBlur = 0; brush.shadowOffsetY = 0;
    brush.strokeStyle = "#DDE1E6"; brush.lineWidth = 1.5;
    for (const [x, y, w, h] of [[48, 48, 528, 72], [48, 168, 880, 580], [952, 168, 440, 580], [48, 772, 1344, 80]]) { rounded(brush, x, y, w, h, 24); brush.stroke(); }
    brush.fillStyle = "#2F5BEA"; rounded(brush, 60, 60, 48, 48, 15); brush.fill();
    brush.save(); brush.translate(84, 84); brush.rotate(-76 * Math.PI / 180);
    brush.strokeStyle = "#FFFFFF"; brush.lineWidth = 5.4;
    brush.globalAlpha = .42; brush.setLineDash([12.3, 3.72]); brush.beginPath(); brush.arc(0, 0, 12.75, 0, Math.PI * 2); brush.stroke();
    brush.globalAlpha = 1; brush.setLineDash([12.3, 3.72, 12.3, 3.72, 12.3, 3.72, 12.3, 150]); brush.beginPath(); brush.arc(0, 0, 12.75, 0, Math.PI * 2); brush.stroke();
    brush.restore(); brush.setLineDash([]);
    brush.fillStyle = "#14171C"; brush.textBaseline = "middle";
    brush.font = "700 26px " + FACE; brush.fillText("OmniFlow", 124, 85);
    brush.fillStyle = "#DDE1E6"; brush.fillRect(266, 66, 1.5, 36);
    brush.fillStyle = "#14171C"; brush.font = "600 22px " + FACE; brush.fillText("Concourse", 284, 85);
    // The Simulation pill: a dashed outline, the mark of anything not observed.
    brush.strokeStyle = "#9AA2AE"; brush.lineWidth = 1.5; brush.setLineDash([4, 3]);
    rounded(brush, 414, 67, 144, 36, 18); brush.stroke();
    brush.beginPath(); brush.arc(434, 85, 5.4, 0, Math.PI * 2); brush.stroke(); brush.setLineDash([]);
    brush.fillStyle = "#5B6472"; brush.font = "600 18px " + FACE; brush.fillText("Simulation", 448, 86);
    // The floor.
    brush.drawImage(picture, 68, 228, 840, 481);
    // The numbers, read from the page as it stands.
    const tiles = [["Waiting", text("waiting")], ["Lanes", text("lanes") + "/2"], ["Blocked", text("blocked")]];
    tiles.forEach(([label, value], index) => {
      const y = 214 + index * 176;
      brush.fillStyle = "#5B6472"; brush.font = "600 20px " + FACE; brush.fillText(label, 992, y);
      brush.fillStyle = "#14171C"; brush.font = "700 92px " + FACE; brush.fillText(value, 988, y + 74);
      if (index < 2) { brush.fillStyle = "#DDE1E6"; brush.fillRect(992, y + 138, 360, 1.5); }
    });
    const clear = text("status") === "Clear";
    brush.fillStyle = clear ? "#1E9E6A" : "#E5352B"; brush.beginPath(); brush.arc(96, 812, 14, 0, Math.PI * 2); brush.fill();
    brush.strokeStyle = "#FFFFFF"; brush.lineWidth = 3.4; brush.lineCap = "round"; brush.lineJoin = "round"; brush.beginPath();
    if (clear) { brush.moveTo(89.5, 812.5); brush.lineTo(94, 817); brush.lineTo(102.5, 807.5); } else { brush.moveTo(89, 812); brush.lineTo(103, 812); }
    brush.stroke();
    brush.fillStyle = "#14171C"; brush.font = "700 30px " + FACE; brush.fillText(text("headline"), 126, 813, 900);
    brush.fillStyle = "#5B6472"; brush.font = "600 20px " + FACE; brush.textAlign = "right";
    brush.fillText(document.getElementById("raya-clock").textContent + " after the staffing choice", 1356, 813);
    const png = await new Promise(resolve => output.toBlob(resolve, "image/png"));
    if (!png) throw new Error("Image export unavailable");
    const download = URL.createObjectURL(png); const link = document.createElement("a");
    link.href = download; link.download = "omniflow-raya-shift.png"; link.click();
    setTimeout(() => URL.revokeObjectURL(download), 30000);
  } finally { URL.revokeObjectURL(url); }
}
saveCard.addEventListener("click", async () => {
  saveCard.disabled = true;
  try {
    await exportCard();
    saveWord.textContent = "Card saved";
  } catch {
    saveWord.textContent = "Try saving again";
  } finally {
    saveCard.disabled = false;
    setTimeout(() => { saveWord.textContent = "Save shift card"; }, 2600);
  }
});

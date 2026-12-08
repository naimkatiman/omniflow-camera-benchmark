const page = document.body;
const spread = document.querySelector(".spread");
const tools = document.getElementById("scene-tools");
const theatre = document.getElementById("theatre");
const shell = [...document.querySelectorAll("header.topbar, footer, .skip")];
tools.hidden = false;

function setTheatre(active) {
  page.classList.toggle("theatre", active);
  theatre.setAttribute("aria-pressed", String(active));
  const label = active ? "Close expanded floor view" : "Expand floor view";
  theatre.setAttribute("aria-label", label);
  theatre.title = label;
  shell.forEach(item => { item.inert = active; });
  if (!active) theatre.focus({ preventScroll: true });
  window.dispatchEvent(new Event("resize"));
}

theatre.addEventListener("click", () => {
  if (page.classList.contains("theatre")) {
    setTheatre(false);
    if (document.fullscreenElement === spread) document.exitFullscreen().catch(() => {});
  } else {
    setTheatre(true);
    if (spread.requestFullscreen) spread.requestFullscreen().catch(() => {});
  }
});
document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement) setTheatre(false);
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && page.classList.contains("theatre")) setTheatre(false);
});
const drawing = document.getElementById("drawing");
function updateDrawing() {
  const supportsModel = page.dataset.render === "ready";
  drawing.hidden = !supportsModel;
  if (!supportsModel) page.classList.remove("drawing");
  const active = page.classList.contains("drawing");
  drawing.setAttribute("aria-pressed", String(active));
  drawing.setAttribute("aria-label", active ? "Return to 3D model" : "Show floor plan");
  drawing.title = drawing.getAttribute("aria-label");
  drawing.textContent = active ? "3D" : "Plan";
}
drawing.addEventListener("click", () => {
  page.classList.toggle("drawing");
  updateDrawing();
});
new MutationObserver(updateDrawing).observe(page, { attributes: true, attributeFilter: ["data-render"] });
updateDrawing();

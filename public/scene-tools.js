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
const footprint = document.getElementById("footprint");
const waitingValue = document.getElementById("waiting");
const zoneCounts = [
  {element:footprint.querySelector('[data-zone="queue"]'), first:0, size:5},
  {element:footprint.querySelector('[data-zone="passage"]'), first:5, size:3},
  {element:footprint.querySelector('[data-zone="entry"]'), first:8, size:3}
];
function updateFootprint() {
  const count = Number(waitingValue.textContent);
  const stale = page.dataset.stale === "true" || !Number.isFinite(count);
  footprint.hidden = false;
  for (const zone of zoneCounts) {
    const occupied = stale ? 0 : Math.max(0, count - zone.first);
    const dots = Array.from({length:zone.size}, (_, index) => {
      const dot = document.createElement("i");
      dot.className = occupied > index ? "filled" : "";
      return dot;
    });
    zone.element.parentElement.setAttribute("aria-label", zone.element.previousElementSibling.textContent + (stale ? ", unknown" : ", " + Math.min(occupied, zone.first < 8 ? zone.size : Infinity) + " people"));
    if (occupied > zone.size && zone.first === 8) {
      const extra = document.createElement("small");
      extra.textContent = "+" + (occupied - zone.size);
      dots.push(extra);
    }
    zone.element.replaceChildren(...dots);
  }
}
new MutationObserver(updateFootprint).observe(waitingValue,{subtree:true,childList:true,characterData:true});
updateFootprint();

const saveCard = document.getElementById("save-card");
function updateSave() {
  saveCard.hidden = page.dataset.stage !== "2" || page.dataset.stale === "true";
}
new MutationObserver(updateSave).observe(page,{attributes:true,attributeFilter:["data-stage","data-stale"]});
updateSave();

async function exportCard() {
  const floor = document.querySelector("#fallback svg");
  if (!floor) throw new Error("Floor unavailable");
  const source = floor.cloneNode(true);
  source.setAttribute("xmlns","http://www.w3.org/2000/svg");
  source.setAttribute("width","900"); source.setAttribute("height","585");
  const raw = new Blob([new XMLSerializer().serializeToString(source)],{type:"image/svg+xml;charset=utf-8"});
  const url = URL.createObjectURL(raw);
  try {
    const picture = new Image();
    picture.src = url;
    await picture.decode();
    const output = document.createElement("canvas");
    output.width = 1440; output.height = 900;
    const brush = output.getContext("2d");
    brush.fillStyle = "#f6f3e7"; brush.fillRect(0,0,1440,900);
    brush.fillStyle = "#102b24"; brush.fillRect(36,38,1368,72);
    brush.fillStyle = "#f8f3e2"; brush.font = "bold 30px Arial";
    brush.fillText("OmniFlow",68,84);
    brush.textAlign = "right"; brush.font = "19px monospace";
    brush.fillText("KUALA LUMPUR  /  SIMULATION",1370,82);
    brush.textAlign = "left";brush.fillStyle="#173e32";brush.font="90px Georgia";
    brush.fillText("Raya concourse.",60,245);
    brush.font="bold 22px monospace";brush.fillText("SHIFT RECORD",66,300);
    const ink = brush.createLinearGradient(490,300,1340,720);
    ink.addColorStop(0,"#426552");ink.addColorStop(1,"#174235");
    brush.fillStyle=ink;brush.fillRect(556,310,811,441);
    brush.drawImage(picture,600,292,712,463);
    brush.fillStyle="#325044";brush.font="25px Arial";brush.fillText("Waiting",69,405);
    brush.font="bold 87px Arial";brush.fillText(waitingValue.textContent,64,500);
    brush.font="25px Arial";brush.fillText("Staffed lanes",69,584);
    brush.font="bold 87px Arial";brush.fillText(document.getElementById("lanes").textContent,64,682);
    brush.fillStyle="#e2e4d5";brush.fillRect(65,780,1299,2);
    brush.fillStyle="#173b2e";brush.font="bold 38px Arial";
    brush.fillText(document.getElementById("headline").textContent,65,840,1120);
    const png=await new Promise(resolve=>output.toBlob(resolve,"image/png"));
    if(!png)throw new Error("Image export unavailable");
    const download=URL.createObjectURL(png);const link=document.createElement("a");
    link.href=download;link.download="omniflow-raya-shift.png";link.click();
    setTimeout(()=>URL.revokeObjectURL(download),30000);
  } finally {URL.revokeObjectURL(url);}
}
saveCard.addEventListener("click", async () => {
  saveCard.disabled = true;
  try {
    await exportCard();
    saveCard.textContent="Card saved";
  } catch {
    saveCard.textContent="Try saving again";
  } finally {
    saveCard.disabled = false;
    setTimeout(()=>{saveCard.textContent="Save shift card ↓";},2600);
  }
});

const lens = document.getElementById("lens");
const floorScene = document.querySelector(".scene");
let focusX = 50, focusY = 50;
function positionLens(x,y) {
  focusX = Math.max(12,Math.min(88,x));
  focusY = Math.max(12,Math.min(88,y));
  floorScene.style.setProperty("--focus-x", focusX + "%");
  floorScene.style.setProperty("--focus-y", focusY + "%");
}
function setLens(active) {
  floorScene.classList.toggle("inspection",active);
  lens.setAttribute("aria-pressed",String(active));
  const label=active ? "Show full floor" : "Inspect floor close-up";
  lens.setAttribute("aria-label",label);
  lens.title = label;
  if (active) positionLens(50,50);
}
lens.hidden=false;
lens.addEventListener("click",()=>setLens(!floorScene.classList.contains("inspection")));
floorScene.addEventListener("pointermove",event=>{
  if(!floorScene.classList.contains("inspection") || event.target.closest("button"))return;
  const rect=floorScene.getBoundingClientRect();
  positionLens(100*(event.clientX-rect.left)/rect.width,100*(event.clientY-rect.top)/rect.height);
});
lens.addEventListener("keydown", event=>{
  if(!floorScene.classList.contains("inspection"))return;
  const shifts={ArrowUp:[0,-10],ArrowDown:[0,10],ArrowLeft:[-10,0],ArrowRight:[10,0]};
  if(event.key==="Escape"){setLens(false);event.stopPropagation();return;}
  const shift=shifts[event.key];
  if(shift){event.preventDefault();positionLens(focusX+shift[0],focusY+shift[1]);}
});

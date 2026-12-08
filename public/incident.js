const scene = document.querySelector(".scene");
const world = document.getElementById("world");
const floor = document.getElementById("fallback");
const cue = document.getElementById("floor-cue");
const leader = document.getElementById("cue-leader");
const path = leader.querySelector("path");
const dot = leader.querySelector("circle");
const waiting = document.getElementById("waiting");
const tools = document.getElementById("extras");

function condition() {
  if (document.body.dataset.stale === "true") return null;
  const n = Number(waiting.textContent);
  if (!Number.isFinite(n)) return null;
  if (n > 8) return {zone:"entrance", count:n-8, name:"Entrance", title:"Entrance spill"};
  if (n > 5) return {zone:"passage", count:n-5, name:"Walkway", title:"Walkway spill"};
  return {zone:"passage", count:0, name:"Walkway", title:"Passage clear"};
}

function fallbackPoint(state) {
  const drawing = floor.querySelector("svg");
  const anchor=drawing?.querySelector('[data-plan-anchor="'+state.zone+'"]');
  const matrix=anchor ? anchor.getScreenCTM() : drawing?.getScreenCTM();
  if(!matrix)return null;
  const coords=anchor ? [anchor.cx.baseVal.value,anchor.cy.baseVal.value]
    : state.zone==="entrance" ? [171,253] : state.count>0 ? [223,214] : [207,214];
  const pt=new DOMPoint(...coords).matrixTransform(matrix);
  const bounds=scene.getBoundingClientRect();
  return {x:pt.x-bounds.left,y:pt.y-bounds.top};
}

function drawFloorOverlap() {
  const svg=floor.querySelector("svg");
  if(!svg || svg.hasAttribute("data-floor-plan") || svg.querySelector("#spill-hatching") || document.body.dataset.stale==="true")return;
  const total=Number(waiting.textContent);
  if(!(total>5))return;
  const ns="http://www.w3.org/2000/svg";
  const marks=document.createElementNS(ns,"g");
  marks.id="spill-hatching";
  marks.innerHTML='<defs><pattern id="passage-stripe" patternUnits="userSpaceOnUse" width="7" height="7"><rect width="7" height="7" fill="#f2d3a0"/><path d="M-1 1l3-3m-2 9 7-7m-1 8 3-3" stroke="#ad6135" stroke-width="1.2"/></pattern></defs>';
  const points=[[223,231],[205,244],[189,256],[171,270],[153,283],[134,296],[116,308],[98,321],[80,333],[63,345]];
  for(const [x,y] of points.slice(0,total-5)){
    const cell=document.createElementNS(ns,"path");
    cell.setAttribute("d","M"+(x-14)+" "+y+"l16-11 14 7-16 11z");
    cell.setAttribute("fill","url(#passage-stripe)");cell.setAttribute("stroke","#a15431");cell.setAttribute("stroke-width",".6");marks.append(cell);
  }
  const route=document.createElementNS(ns,"path");route.setAttribute("d","M309 170l-75 54");route.setAttribute("stroke","#f5dda8");route.setAttribute("stroke-width","2");route.setAttribute("stroke-dasharray","4 5");marks.append(route);
  const counters=[...svg.children].find(node=>node.localName==="g");svg.insertBefore(marks,counters||null);
}

function place() {
  drawFloorOverlap();
  const state=condition();
  const hide=!state || scene.classList.contains("inspection") || scene.clientHeight<205;
  cue.hidden=hide;
  leader.toggleAttribute("hidden",hide);
  if(hide) return;
  const focused=tools.querySelector('[data-view="'+state.zone+'"]')?.getAttribute("aria-pressed")==="true";
  cue.dataset.level=state.count===0?"clear":"spill";
  cue.setAttribute("aria-pressed",String(focused));
  cue.setAttribute("aria-label",focused?"Return to the floor overview":"Inspect "+state.name.toLowerCase()+", "+state.count+" waiting");
  cue.querySelector("b").textContent=focused ? state.name+" · "+state.count : state.title;
  cue.querySelector("small").textContent=focused?"Back to floor":"Inspect floor";
  const modelVisible=document.body.dataset.render==="ready"&&!document.body.classList.contains("drawing");
  const loc=modelVisible && world.dataset.cueZone===state.zone ? {x:Number(world.dataset.cueX)*scene.clientWidth,y:Number(world.dataset.cueY)*scene.clientHeight} : modelVisible ? null : fallbackPoint(state);
  if(!loc||!Number.isFinite(loc.x)||!Number.isFinite(loc.y)||loc.x<0||loc.x>scene.clientWidth||loc.y<0||loc.y>scene.clientHeight){leader.setAttribute("hidden","");return;}
  const sx=cue.offsetLeft+Math.min(cue.offsetWidth*.65,90),sy=cue.offsetTop+cue.offsetHeight;
  const elbow=Math.min(Math.max(sy+6,loc.y-18),sy+24);
  path.setAttribute("d","M"+sx+" "+sy+" V"+elbow+" L"+loc.x.toFixed(1)+" "+loc.y.toFixed(1));
  dot.setAttribute("cx",loc.x.toFixed(1));dot.setAttribute("cy",loc.y.toFixed(1));
  leader.dataset.level=cue.dataset.level;
}

cue.addEventListener("click",()=>{
  const state=condition();
  if(!state)return;
  const next=cue.getAttribute("aria-pressed")==="true"?"overview":state.zone;
  tools.querySelector('[data-view="'+next+'"]')?.click();
  place();
});
let frame=0;
function schedule(){
  if(!frame)frame=requestAnimationFrame(()=>{frame=0;place();});
}
world.addEventListener("floorprojection",schedule);
new ResizeObserver(schedule).observe(scene);
new MutationObserver(schedule).observe(document.body,{attributes:true,attributeFilter:["data-stale","data-render","data-stage","class"]});
new MutationObserver(schedule).observe(scene,{attributes:true,attributeFilter:["class"]});
new MutationObserver(schedule).observe(waiting,{childList:true,subtree:true,characterData:true});
new MutationObserver(schedule).observe(tools,{attributes:true,subtree:true,attributeFilter:["aria-pressed"]});
schedule();

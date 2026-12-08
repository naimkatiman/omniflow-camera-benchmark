import * as THREE from './vendor/three.module.js';
import { drawShopper } from './shoppers.js';

// The arcade keeps its own scenery colours. Everything that reports crowd state
// uses the store twin's tokens, so red, amber and blue mean the same on both floors.
const ink = '#124a45', jade = '#237d6f', pale = '#a8cbb7', brass = '#d6a55d';
const cream = '#fbf3e4', coral = '#e56e50', wood = '#986749';
const stone = ['#f0eade', '#faf6ee'], slab = '#fbfbfc';
const token = { system:'#2F5BEA', clear:'#1E9E6A', building:'#F2A900', spilling:'#F26A1B', blocked:'#E5352B', uncertain:'#8A93A0' };
const SIGN_FONT = '"Plus Jakarta Sans Variable", "Plus Jakarta Sans", Arial, sans-serif';
const defaults = { checkout:[1.05,.3], passage:[-.53,1.58], entrance:[-1.99,1.66] };

export async function mountWorld(host, { onSelect, frame } = {}) {
  // The painted signs use the page's typeface, so it has to be ready before they are drawn.
  try { await Promise.race([document.fonts.load('800 64px ' + SIGN_FONT), new Promise(done => setTimeout(done, 1200))]); } catch { /* signs fall back to the system face */ }
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFShadowMap;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const canvas = renderer.domElement;
  canvas.style.cssText = 'display:block;width:100%;height:100%;';
  canvas.setAttribute('aria-hidden', 'true');
  host.append(canvas);
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-8,8,5,-5,.1,100);
  const sun = new THREE.DirectionalLight('#fff4dc', 2.05);
  sun.position.set(-5, 9, 6);
  sun.castShadow=true;
  sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-9,right:9,top:8,bottom:-8,near:.5,far:29});
  sun.shadow.normalBias=.014;sun.shadow.bias=-.00020;sun.shadow.radius=2.2;
  scene.add(sun, new THREE.HemisphereLight('#eef3f8','#cdc5b8',1.38));
  const shape = new THREE.Shape();
  shape.moveTo(-.5,0); shape.lineTo(-.5,1.5); shape.lineTo(.5,1.5); shape.lineTo(.5,0);
  shape.lineTo(.36,0); shape.lineTo(.36,.70); shape.bezierCurveTo(.36,.98,.19,1.1,0,1.24);
  shape.bezierCurveTo(-.19,1.1,-.36,.98,-.36,.70); shape.lineTo(-.36,0); shape.closePath();
  const forms = {
    box: new THREE.BoxGeometry(1,1,1), pill: new THREE.SphereGeometry(.5,16,10),
    drum: new THREE.CylinderGeometry(.5,.5,1,20), taper: new THREE.CylinderGeometry(.36,.50,1,16),
    arch: new THREE.ExtrudeGeometry(shape,{depth:1, bevelEnabled:false,curveSegments:12})
  };
  const palette = new THREE.MeshStandardMaterial({roughness:.73,metalness:.025});
  const batches = new Map(), meshes = [], poses = new THREE.Object3D();
  let shift=null;
  let animation=0;
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  const narrow=window.matchMedia('(max-width: 720px)');
  const transitions=[];
  function part(kind,x,y,z,sx,sy,sz,color,rz=0,ry=0,rx=0) {
    if (!batches.has(kind)) batches.set(kind,[]);
    batches.get(kind).push([x,y,z,sx,sy,sz,color,rz,ry,rx,shift]);
  }
  const box=(...v)=>part('box',...v), pill=(...v)=>part('pill',...v), drum=(...v)=>part('drum',...v);
  function flush() {
    for(const [kind,items] of batches){
      const mesh=new THREE.InstancedMesh(forms[kind],palette,items.length);
      items.forEach(([x,y,z,sx,sy,sz,col,rz,ry,rx],i)=>{
        poses.position.set(x,y,z); poses.scale.set(sx,sy,sz); poses.rotation.set(rx,ry,rz); poses.updateMatrix();
        mesh.setMatrixAt(i,poses.matrix); mesh.setColorAt(i,new THREE.Color(col));
      });
      items.forEach((item,i)=>{if(item[10])transitions.push({mesh,i,x:item[0],z:item[2],offset:item[10]});});
      mesh.castShadow=true;mesh.receiveShadow=true;
      scene.add(mesh);meshes.push(mesh);
    }
    batches.clear();
  }

  // The model stands on the page as on a studio table: a soft contact shade under the slab.
  const shadowPaper=document.createElement('canvas');shadowPaper.width=256;shadowPaper.height=256;
  const shade=shadowPaper.getContext('2d');
  const grad=shade.createRadialGradient(128,128,40,128,128,127);
  grad.addColorStop(0,'rgba(20,23,28,.30)');grad.addColorStop(.55,'rgba(20,23,28,.13)');grad.addColorStop(1,'rgba(20,23,28,0)');
  shade.fillStyle=grad;shade.fillRect(0,0,256,256);
  const shadowMap=new THREE.CanvasTexture(shadowPaper), shadowMat=new THREE.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false,toneMapped:false});
  const shadowPlane=new THREE.PlaneGeometry(20.5,13.2);
  const shadow=new THREE.Mesh(shadowPlane,shadowMat);shadow.position.set(.45,-.585,.5);shadow.rotation.x=-Math.PI/2;scene.add(shadow);
  // A thick white base slab with a brass inlay, then the stone floor at the scale of the people.
  box(0,-.33,0,12.86,.50,7.13,slab);
  box(0,-.075,0,12.56,.03,6.83,brass);
  box(0,-.05,0,12.50,.14,6.77,cream);
  for(let i=0;i<12;i++) for(let j=0;j<7;j++)
    box(-5.66+i*1.03,.029,-2.88+j*.96,1.019,.02,.949,stone[(i+j)%2]);
  box(.1,.082,1.72,12.12,.033,1.24,pale);
  for(const z of [1.08,2.36]) box(.1,.091,z,12.12,.04,.048,jade);
  for(let n=0;n<10;n++) box(-5.48+n*1.21,.112,1.72,.54,.02,.035,cream);

  // Three adjoining shop bays and the raised rear cornice.
  for(const [x,width,wall] of [[-4.15,3.40,jade],[-.48,3.67,'#cf9e65'],[3.55,4.12,'#4b9b90']]){
    box(x,1.08,-2.83,width,2.1,.35,wall);
    box(x,2.17,-2.84,width+.10,.16,.53,cream);
    box(x,2.31,-2.86,width+.18,.13,.56,ink);
    for(const dx of [-.31,.31]){
      box(x+dx*width,1,-2.59,.18,1.96,.24,cream);
      box(x+dx*width,.17,-2.55,.31,.22,.33,pale);
      box(x+dx*width,2.02,-2.52,.36,.16,.38,brass);
    }
    part('arch',x,.14,-2.61,width*.68,1.18,.20,cream);
    box(x, .94,-2.57,width*.49,1.62,.055,ink);
    box(x,.50,-2.21,width*.50,.80,.59,wall);
    box(x,.95,-2.18,width*.57,.12,.76,cream);
  }
  function till(x) {
    box(x,.39,-.91,1.63,.74,.92,jade);
    box(x,.77,-.89,1.77,.12,1.01,cream);
    box(x,.695,-.445,1.72,.040,.035,brass);
    for(const end of [-1,1]) box(x+end*.82,.39,-.905,.04,.58,.86,ink);
    box(x,.36,-.435,1.39,.44,.045,pale);
    for(let j=0;j<8;j++) box(x-.57+j*.16,.36,-.40,.045,.36,.028,jade);
    box(x+.43,.91,-.87,.36,.17,.28,ink);
    box(x+.44,1.05,-.94,.42,.25,.07,'#304643',0,0,-.18);
  }
  till(.90);till(3.57);
  for(const [x,z] of [[-5.46,-.48],[-4.30,-.48],[4.76,.35]]){
    drum(x,.28,z,.60,.50,.60,wood);
    pill(x,.78,z,.83,.88,.78,jade);
    pill(x-.13,1.02,z,.48,.54,.45,'#77a76d');
  }
  const shopperParts={part,box,pill,drum};
  function person(x,z,i,staff=false){
    drawShopper(shopperParts,x,z,i,staff);
  }
  person(.7,-1.70,3,true);person(-3.75,-1.36,8);person(-2.62,.63,11);person(5.29,-.61,2);
  // Striped fabric slopes toward the front of each open shop.
  for(const [x,w,c] of [[-4.15,3.38,'#24897c'],[-.48,3.57,'#c56549'],[3.55,4.04,'#2c8c81']]){
    for(let j=0;j<11;j++){
      const sw=w/11, xx=x-w/2+(j+.5)*sw, stripe=j%2?cream:c;
      box(xx,1.91,-2.02,sw+.004,.085,1.30,stripe,0,0,-.24);
      box(xx,1.65,-1.39,sw+.004,.22,.085,stripe);
      pill(xx,1.56,-1.39,sw,.16,.09,stripe);
    }
    for(const d of [-1,1]){
      box(x+d*w*.44,.88,-1.49,.068,1.53,.068,brass);
      box(x+d*w*.44,.14,-1.49,.14,.10,.14,cream);
    }
    box(x,2.43,-2.88,w*.77,.21,.26,c);
    box(x,2.56,-2.88,w*.54,.09,.25,cream);
    for(const d of [-1,1]) drum(x+d*w*.38,2.60,-2.86,.105,.32,.105,brass);
  }
  // A carved pediment marks the centre of the row.
  for(let j=-3;j<=3;j++)box(-.48+j*.24,2.54+(3-Math.abs(j))*.063,-2.82,.244,.31,.29,'#d4a16a');
  pill(-.48,2.96,-2.82,.17,.19,.17,brass);
  const printed=[];
  function label(text,x,y,z,width,height,bg,fg,faceUp=false){
    const paper=document.createElement('canvas');
    paper.width=640;paper.height=Math.round(640*height/width);
    const ctx=paper.getContext('2d');
    ctx.fillStyle=bg;ctx.fillRect(0,0,paper.width,paper.height);
    ctx.fillStyle=fg;ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font='800 '+Math.floor(paper.height*.58)+'px '+SIGN_FONT;
    ctx.fillText(text,320,paper.height*.54,590);
    const tex=new THREE.CanvasTexture(paper);tex.colorSpace=THREE.SRGBColorSpace;
    const mat=new THREE.MeshBasicMaterial({map:tex,toneMapped:false});
    const geo=new THREE.PlaneGeometry(width,height), panel=new THREE.Mesh(geo,mat);
    panel.position.set(x,y,z);if(faceUp)panel.rotation.x=-Math.PI/2;scene.add(panel);printed.push([tex,mat,geo]);
  }
  label('KEDAI  RAYA',-4.15,2.14,-2.551,2.78,.29,ink,cream);
  label('PASAR  SENI',-.48,2.14,-2.551,2.80,.29,'#814931',cream);
  label('CHECKOUT',3.55,2.14,-2.551,3.19,.29,ink,cream);
  // A physical gate and brass inlay distinguish the entrance from the pedestrian route.
  // The near threshold and the tills share the same sidewalk, so a queue can
  // visibly snake through all three zones without breaking into separate crowds.
  for(const dz of [-.66,.66]){
    box(-1.99,.77,1.66+dz,.105,1.28,.105,ink);
    drum(-1.99,1.46,1.66+dz,.15,.09,.15,brass);
  }
  box(-1.99,1.53,1.66,.26,.095,1.50,cream);
  box(-1.99,1.59,1.66,.30,.035,1.54,brass);
  for(const z of [1.00,2.32]){
    box(-1.99,.20,z,.23,.15,.19,ink);
    box(-1.99,1.42,z,.22,.08,.17,brass);
  }
  // The physical queue guide ends before the public walkway starts.
  const posts=[[1.60,-.30],[1.31,.33],[.96,.93]];
  for(const [x,z] of posts){
    drum(x,.15,z,.18,.055,.18,ink);drum(x,.39,z,.043,.46,.043,brass);
    pill(x,.64,z,.083,.083,.083,brass);
  }
  for(let i=0;i<posts.length-1;i++){
    const [x,z]=posts[i],[nx,nz]=posts[i+1],dx=nx-x,dz=nz-z;
    box((x+nx)/2,.55,(z+nz)/2,.039,.053,Math.hypot(dx,dz),ink,0,Math.atan2(dx,dz));
  }
  box(-1.53,.124,1.66,.047,.012,1.19,cream);
  for(const x of [-3.9,-1.55,1.5,4.82]){
    for(const dir of [-1,1])box(x,.116,1.72+dir*.09,.34,.017,.055,cream,0,dir*.55);
  }
  label('LALUAN',-2.8,.119,1.72,1.26,.32,jade,cream,true);
  // Small quatrefoil border runs along the street-facing edge of the base.
  for(let i=0;i<40;i++){
    const x=-5.95+i*.305;
    box(x,.06,3.08,.281,.017,.28,i%2===0?jade:pale);
    box(x,.076,3.08,.146,.016,.146,cream,0,Math.PI/4);
    box(x,.088,3.08,.066,.013,.066,brass,0,Math.PI/4);
  }
  for(const z of [2.89,3.27])box(0,.065,z,12.16,.02,.04,brass);
  // Louvred shutters give the ceramic facades deep, legible recesses.
  for(const p of [-4.15,-.48,3.55]){
    for(const sign of [-1,1]){
      const x=p+sign*.79;box(x,1.48,-2.49,.42,.72,.07,ink);
      for(let i=0;i<6;i++)box(x,1.19+i*.105,-2.435,.37,.054,.07,pale,0,0,-.22);
    }
  }
  // Keep the two staffed counters visible above the people even at phone scale.
  for(const [i,x] of [[1,.90],[2,3.57]]){
    box(x-.66,1.09,-1.16,.05,.63,.05,brass);
    box(x-.66,1.43,-1.16,.49,.37,.09,ink);
    label(String(i),x-.66,1.43,-1.106,.46,.33,ink,cream);
  }
  // Transom screens contain a carved sunburst, symmetrical on the three bays.
  for(const x of [-4.15,-.48,3.55]){
    box(x,2.46,-2.72,1.18,.28,.12,ink);
    for(let i=0;i<7;i++){
      const shift=(i-3)*.145;box(x+shift,2.46,-2.645,.036,.258,.032,brass,shift*.66);
    }
  }
  // Textile rolls and trays define a deep foreground beneath the left arcade.
  for(let i=0;i<7;i++){
    const x=-4.75+i*.18;
    part('drum',x,1.04,-2.07,.155,.56,.155,[brass,'#c88872',jade][i%3],0,0,Math.PI/2);
    box(x,1.07,-1.81,.093,.054,.040,cream);
  }
  for(const x of [-1.18,-.78,-.36,.05]) {
    box(x,1.04,-2.11,.29,.13,.38,wood);
    pill(x,1.15,-2.12,.20,.17,.22,brass);
  }
  // Small outboard planters frame the entrance and checkout without screening the queue.
  for(const [x,z,h] of [[-5.55,-2.39,2.74],[5.56,-2.15,2.53],[5.47,2.63,1.66]]){
    box(x,.20,z,.79,.32,.72,wood);box(x,.38,z,.86,.10,.79,cream);box(x,.43,z,.70,.03,.63,'#6a674a');
    part('taper',x,h/2+.21,z,.17,h-.35,.17,wood,0);
    for(let j=0;j<9;j++){
      const a=j*2.39996,dx=Math.cos(a),dz=Math.sin(a),len=j%2?.69:.53;
      const tint=['#337c63','#509468','#7ca36b'][j%3];
      for(let f=1;f<=4;f++){
        const t=f/4;
        const lift=(Math.sin(t*Math.PI)*.19)-(t*t*.32);
        pill(x+dx*t*len,h+lift,z+dz*t*len,.29*(1.3-t*.55),.087,.48*(1.22-t*.35),tint,0,Math.PI/2-a);
      }
    }
  }
  // Woven ketupat ornaments strung above the rear shops.
  for(let j=0;j<12;j++){
    const x=-5.39+j*.94,y=2.74-.28*Math.sin(Math.PI*j/11);
    box(x,y,-1.89,.96,.023,.023,wood, -.075*Math.cos(Math.PI*j/11));
    if(j%2===0){
      box(x,y-.10,-1.89,.025,.20,.025,brass);
      box(x,y-.26,-1.89,.19,.19,.12,j%4===0?jade:brass,Math.PI/4);
      box(x-.033,y-.43,-1.89,.029,.18,.022,brass,-.14);
      box(x+.043,y-.42,-1.89,.029,.14,.022,pale,.18);
    }
  }
  /*BUILD*/
  flush();
  const fixedCount=meshes.length;
  // A hairline in OmniFlow's blue marks the zone under the pointer and the zone in view.
  const outlineMat=new THREE.MeshBasicMaterial({color:token.system,toneMapped:false});
  const outlines={};
  for(const [zone,[l,r,n,f]] of Object.entries({checkout:[.02,4.62,-.5,1.02],passage:[-1.3,5.9,1.14,2.3],entrance:[-5.9,-1.42,1.14,2.3]})){
    const group=new THREE.Group();
    for(const [x,z,sx,sz] of [[(l+r)/2,n,r-l+.04,.04],[(l+r)/2,f,r-l+.04,.04],[l,(n+f)/2,.04,f-n],[r,(n+f)/2,.04,f-n]]){
      const edge=new THREE.Mesh(forms.box,outlineMat);edge.position.set(x,.142,z);edge.scale.set(sx,.006,sz);group.add(edge);
    }
    group.visible=false;scene.add(group);outlines[zone]=group;
  }
  function outline(){for(const [zone,group] of Object.entries(outlines))group.visible=zone===hovered||zone===view;}
  let lastLanes=1;
  let model={stage:'normal',waiting:3,interrupted:false,lanes:1};
  let oldPlaces=[];
  function dynamic(){
    cancelAnimationFrame(animation);transitions.length=0;
    const newPlaces=[];
    for(const mesh of meshes.splice(fixedCount)){scene.remove(mesh);mesh.dispose();}
    const count=Math.max(0,Math.min(36,Math.round(Number(model.waiting)||0)));
    const lost=model.interrupted;
    // The painted hatch follows only the occupied length of each public route:
    // a tinted field, a solid edge and broad diagonal stripes, as on the store twin's floor.
    function markOverlap(left,right,near,far,color,field) {
      box((left+right)/2,.111,(near+far)/2,right-left,.009,far-near,field);
      box((left+right)/2,.119,near,right-left,.008,.05,color);
      box((left+right)/2,.119,far,right-left,.008,.05,color);
      box(left,.119,(near+far)/2,.05,.008,far-near,color);
      box(right,.119,(near+far)/2,.05,.008,far-near,color);
      for(let x=left-(far-near);x<right;x+=.25) {
        const start=Math.max(0,left-x),end=Math.min(far-near,right-x);
        if(end-start<.05)continue;
        const mid=(start+end)/2;
        box(x+mid,.117,near+mid,(end-start)*Math.SQRT2,.007,.082,color,0,-Math.PI/4);
      }
    }
    if (lost) {
      // No reading: the public route is hatched grey, never coloured.
      markOverlap(-3.36,.30,1.13,2.18,token.uncertain,'#eef0f3');
    } else if (count>5) {
      const inPassage=Math.min(count-5,3);
      markOverlap(.55-inPassage*.54-.28,.30,1.13,2.18,token.blocked,'#fde9e6');
      if(count>8){
        const inDoor=count-8;
        markOverlap(-1.66-Math.min(inDoor-1,5)*.50-.27,-1.38,
          Math.max(-.68,1.14-Math.floor((inDoor-1)/6)*.53),2.18,token.blocked,'#fde9e6');
      }
      // The queue leaving its guide posts: the spilling colour.
      for(let k=0;k<7;k++) box(1.15-k*.100,.117,-.14+k*.195,.05,.009,.13,token.spilling,0,-.45);
    }
    for(let i=0;i<count;i++){
      // The simulation allocates five people at the tills, three in the through-route,
      // then the rest at the entrance. Show those same thresholds in the miniature.
      const lane=model.lanes>1?i%2:0, k=model.lanes>1?Math.floor(i/2):i;
      let xx=(lane?3.92:1.28)-k*.19,z=-.27+k*.344;
      if(i>=5 && i<8){xx=.55-(i-4)*.54;z=1.40+(i-5)*.115;}
      if(i>=8){const atDoor=i-8;xx=-1.66-(atDoor%6)*.50;z=1.65-(Math.floor(atDoor/6)%5)*.53;}
      const old=oldPlaces[i];
      if(oldPlaces.length && !motion.matches){
        const dx=(old?old.x:-2.58)-xx,dz=(old?old.z:1.78)-z;
        if(Math.abs(dx)+Math.abs(dz)>.03)shift=[dx,dz,i];
      }
      // Waiting stands on amber. Standing in the public route stands on red.
      if(i>=5){
        drum(xx,.126,z,.58,.012,.53,token.blocked);
        drum(xx,.135,z,.43,.011,.39,'#fff3f1');
      }else{
        drum(xx,.118,z,.40,.010,.36,token.building);
        drum(xx,.124,z,.30,.010,.27,'#fff6dc');
      }
      person(xx,z,i);newPlaces.push({x:xx,z});shift=null;
    }
    oldPlaces=newPlaces;
    if(model.lanes>1){
      // The second cashier walks in from the side the first time the lane opens.
      if(lastLanes===1&&newPlaces.length&&!motion.matches)shift=[2.5,.95,4];
      person(3.53,-1.63,2,true);shift=null;
    }
    lastLanes=model.lanes>1?2:1;
    // The light bar over each till: dark when closed, white when staffed,
    // system blue on the lane OmniFlow opened.
    for(const [n,x] of [[1,.90],[2,3.57]]){
      const lamp=lost?token.uncertain:n>model.lanes?'#4d5a5a':n===2?token.system:'#ffffff';
      box(x-.66,1.65,-1.16,.41,.06,.09,lamp);
    }
    const mark=lost?token.uncertain:count>5?token.blocked:token.clear;
    for(const x of [.87,3.55]) drum(x,.858,-.65,.17,.06,.17,x>3&&model.lanes<2?'#aba69a':mark);
    for(let j=0;j<3;j++){
      box(-4.84+j*.67,.34,-1.48,.48,.61,.48,wood);
      for(let n=0;n<6;n++)pill(-4.93+j*.67+(n%2)*.17,.68,-1.63+Math.floor(n/2)*.16,.19,.19,.19,j===1?brass:coral);
    }
    /*STATE*/
    flush();
  }

  let view='incident', angle=0;
  const views={overview:[0,.96,0,.968,.48],checkout:[2.03,.68,-.54,1.44,.38],passage:[-.42,.51,1.28,2.13,.48],entrance:[-1.73,.66,1.39,2.21,.41]};
  // On a phone the incident view is its own shot; while the camera glides there, `current` leads.
  let current=[...views.overview],flight=0,gliding=false;
  // Close-up: a sub-rectangle of the full view rendered at full resolution, so it stays sharp.
  const lens={k:1,x:0,y:0};
  let intro=motion.matches?1:0;
  function incidentShot(){
    // On a phone, look diagonally from the entrance: both tills and the public
    // threshold stay in the same frame throughout dispatch.
    return host.clientWidth<340 ? [.12,1.20,.34,2.30,-.54] : [.63,.70,.34,2.30,-.54];
  }
  function activeShot(){
    if(view!=='incident'||!narrow.matches||gliding)return current;
    return incidentShot();
  }
  // The free rectangle between the floating cards, in canvas pixels. The model is composed inside it.
  function freeRect(w,h){
    if(frame){
      const a=host.getBoundingClientRect(),b=frame.getBoundingClientRect();
      if(b.width>40&&b.height>40)return {x:b.left-a.left,y:b.top-a.top,w:b.width,h:b.height};
    }
    return {x:0,y:0,w,h};
  }
  const anchor=new THREE.Vector3();
  function project(x,z,w,h){
    anchor.set(x,.13,z).project(camera);
    return {x:(anchor.x+1)/2*w,y:(1-anchor.y)/2*h};
  }
  function centre(places,from,to,fallback){
    const group=places.slice(from,to);
    if(!group.length)return fallback;
    return [group.reduce((sum,p)=>sum+p.x,0)/group.length,group.reduce((sum,p)=>sum+p.z,0)/group.length];
  }
  let queued=0;
  function draw(){
    queued=0;
    const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;
    renderer.setSize(w,h,false);
    const shot=activeShot(), free=freeRect(w,h);
    const ease=1-Math.pow(1-intro,3);
    // World units per pixel: the whole base fits the free rectangle at zoom 1.
    const scale=Math.max(8.32/free.h,15.06/free.w)/(shot[3]*(.93+.07*ease));
    const ox=free.x+free.w/2-w/2, oy=free.y+free.h/2-h/2;
    camera.left=-(w/2+ox)*scale;camera.right=(w/2-ox)*scale;camera.top=(h/2+oy)*scale;camera.bottom=-(h/2-oy)*scale;
    camera.zoom=1;
    if(lens.k>1.001)camera.setViewOffset(w,h,lens.x,lens.y,w/lens.k,h/lens.k);else camera.clearViewOffset();
    const target=new THREE.Vector3(shot[0],shot[1],shot[2]);
    const az=shot[4]+angle+(1-ease)*.16, distance=20, elevation=11.3;
    /*CAMERA*/
    camera.position.set(target.x+Math.sin(az)*distance,target.y+elevation,target.z+Math.cos(az)*distance);
    camera.lookAt(target);camera.updateProjectionMatrix();renderer.render(scene,camera);
    const count=model.interrupted?0:oldPlaces.length;
    const lanes=model.lanes>1?2:1;
    const head=centre(oldPlaces,0,Math.min(count,5),defaults.checkout);
    host.dispatchEvent(new CustomEvent('floorprojection',{detail:{
      // The tills call-out points at the counters themselves, the other two at the people in the way.
      checkout:project(lanes>1?2.3:head[0]+.55,lanes>1?-.62:head[1]-.5,w,h),
      passage:project(...centre(oldPlaces,5,8,defaults.passage),w,h),
      entrance:project(...centre(oldPlaces,8,9,defaults.entrance),w,h)
    }}));
  }
  function requestDraw(){if(!queued)queued=requestAnimationFrame(draw);}
  const observer=new ResizeObserver(()=>{clampLens();draw();});observer.observe(host);if(frame)observer.observe(frame);
  function setView(next){
    const origin=[...activeShot()];
    view=next==='incident'?'incident':Object.hasOwn(views,next)?next:'overview';outline();
    const end=view==='incident'?(narrow.matches?incidentShot():views.overview):views[view];
    cancelAnimationFrame(flight);gliding=false;
    if(motion.matches){current=[...end];draw();return;}
    const start=performance.now();gliding=true;
    function glide(now){
      const t=Math.min(1,(now-start)/760),p=1-Math.pow(1-t,4);
      current=origin.map((n,i)=>n+(end[i]-n)*p);
      draw();
      if(t<1)flight=requestAnimationFrame(glide);else gliding=false;
    }
    flight=requestAnimationFrame(glide);
  }
  function clampLens(){
    const w=host.clientWidth,h=host.clientHeight;
    lens.k=Math.max(1,Math.min(2.6,lens.k));
    lens.x=Math.max(0,Math.min(w-w/lens.k,lens.x));lens.y=Math.max(0,Math.min(h-h/lens.k,lens.y));
  }
  // Zoom to `k` keeping the canvas point (px, py) under the pointer.
  function zoomAt(k,px,py){
    const fullX=lens.x+px/lens.k, fullY=lens.y+py/lens.k;
    lens.k=k;lens.x=fullX-px/k;lens.y=fullY-py/k;clampLens();
    host.dispatchEvent(new CustomEvent('floorzoom',{detail:{k:lens.k}}));
    requestDraw();
  }
  // The close-up button: magnify by `k` about a focus given as a fraction of the view.
  function setLens(k,fx=.5,fy=.5){
    const w=host.clientWidth,h=host.clientHeight;
    lens.k=k;lens.x=fx*(1-1/k)*w;lens.y=fy*(1-1/k)*h;clampLens();requestDraw();
  }
  const ray=new THREE.Raycaster(),ground=new THREE.Plane(new THREE.Vector3(0,1,0),-.12),point=new THREE.Vector3();
  function zoneAt(event){
    const rect=canvas.getBoundingClientRect(),x=(event.clientX-rect.left)/rect.width,y=(event.clientY-rect.top)/rect.height;
    ray.setFromCamera(new THREE.Vector2(x*2-1,1-y*2),camera);
    if(!ray.ray.intersectPlane(ground,point)||Math.abs(point.x)>6.3||Math.abs(point.z)>3.5)return null;
    return point.x<-1.34&&point.z>.75?'entrance':point.z>1.0?'passage':'checkout';
  }
  const touches=new Map();
  let pointer=null, pinch=null, hovered=null;
  function hover(zone){
    if(zone===hovered)return;
    hovered=zone;canvas.style.cursor=zone?'pointer':'grab';outline();requestDraw();
    host.dispatchEvent(new CustomEvent('floorhover',{detail:{zone}}));
  }
  function begin(event){
    if(event.button!==0)return;
    touches.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(touches.size===2){
      const [a,b]=[...touches.values()];
      pinch={gap:Math.hypot(a.x-b.x,a.y-b.y)||1,k:lens.k};pointer=null;return;
    }
    pointer={id:event.pointerId,x:event.clientX,y:event.clientY,angle,moved:false};
    canvas.setPointerCapture?.(event.pointerId);
  }
  function move(event){
    if(touches.has(event.pointerId))touches.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(pinch&&touches.size===2){
      const [a,b]=[...touches.values()],rect=canvas.getBoundingClientRect();
      zoomAt(pinch.k*Math.hypot(a.x-b.x,a.y-b.y)/pinch.gap,(a.x+b.x)/2-rect.left,(a.y+b.y)/2-rect.top);
      return;
    }
    if(!pointer){if(event.pointerType==='mouse')hover(zoneAt(event));return;}
    if(event.pointerId!==pointer.id)return;
    const dx=event.clientX-pointer.x;
    if(Math.abs(dx)<5)return;
    pointer.moved=true;canvas.style.cursor='grabbing';
    angle=THREE.MathUtils.clamp(pointer.angle+dx/host.clientWidth*1.7,-.65,.65);requestDraw();
  }
  function end(event){
    touches.delete(event.pointerId);
    if(touches.size<2)pinch=null;
    if(!pointer||pointer.id!==event.pointerId)return;
    const travel=Math.hypot(event.clientX-pointer.x,event.clientY-pointer.y);pointer=null;
    canvas.style.cursor=hovered?'pointer':'grab';
    if(travel>8)return;
    const chosen=zoneAt(event);
    if(!chosen)return;
    const next=view===chosen?'overview':chosen;setView(next);onSelect?.(next);
  }
  function cancel(event){touches.delete(event.pointerId);if(touches.size<2)pinch=null;pointer=null;}
  function leave(){if(!pointer)hover(null);}
  function wheel(event){
    event.preventDefault();
    const rect=canvas.getBoundingClientRect();
    zoomAt(Math.max(1,Math.min(2.6,lens.k*Math.exp(-event.deltaY*.0016))),event.clientX-rect.left,event.clientY-rect.top);
  }
  function fromTools(event){setLens(event.detail.k,event.detail.fx,event.detail.fy);}
  canvas.style.cursor='grab';canvas.style.touchAction='none';
  canvas.addEventListener('pointerdown',begin);canvas.addEventListener('pointermove',move);
  canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',cancel);canvas.addEventListener('pointerleave',leave);
  canvas.addEventListener('wheel',wheel,{passive:false});
  host.addEventListener('floorlens',fromTools);
  narrow.addEventListener('change',requestDraw);

  function update(next){
    model={...model,...next};dynamic();
    if(!transitions.length){draw();return;}
    const start=performance.now();
    function walk(now){
      let done=true;
      for(const {mesh,i,x,z,offset} of transitions){
        const t=Math.max(0,Math.min(1,(now-start-offset[2]*14)/900));
        const ease=t*t*(3-2*t);
        const a=mesh.instanceMatrix.array,base=i*16;
        a[base+12]=x+offset[0]*(1-ease); a[base+14]=z+offset[1]*(1-ease);
        mesh.instanceMatrix.needsUpdate=true;
        if(t<1)done=false;
      }
      draw();if(!done)animation=requestAnimationFrame(walk);
    }
    walk(start);
  }
  // The model settles into place once, the first time it is shown.
  let arrival=0;
  function arrive(){
    if(intro>=1)return;
    const start=performance.now();
    function settle(now){
      intro=Math.min(1,(now-start)/1100);draw();
      if(intro<1)arrival=requestAnimationFrame(settle);
    }
    arrival=requestAnimationFrame(settle);
  }
  function dispose(){
    observer.disconnect();cancelAnimationFrame(animation);cancelAnimationFrame(arrival);cancelAnimationFrame(queued);
    shadowPlane.dispose();shadowMat.dispose();shadowMap.dispose();outlineMat.dispose();
    printed.flat().forEach(resource=>resource.dispose());
    cancelAnimationFrame(flight);
    canvas.removeEventListener('pointerdown',begin);canvas.removeEventListener('pointermove',move);
    canvas.removeEventListener('pointerup',end);canvas.removeEventListener('pointercancel',cancel);canvas.removeEventListener('pointerleave',leave);
    canvas.removeEventListener('wheel',wheel);host.removeEventListener('floorlens',fromTools);narrow.removeEventListener('change',requestDraw);
    for(const mesh of meshes)mesh.dispose();
    for(const geo of Object.values(forms))geo.dispose();
    palette.dispose();renderer.dispose();canvas.remove();
  }
  update(model);
  return {update,dispose,setView,arrive};
}

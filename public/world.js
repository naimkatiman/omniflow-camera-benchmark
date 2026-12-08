import * as THREE from './vendor/three.module.js';
import { drawShopper } from './shoppers.js';

const ink = '#124a45', jade = '#237d6f', pale = '#a8cbb7', brass = '#d6a55d';
const cream = '#ffefd2', tile = '#e4c9a6', coral = '#e56e50', wood = '#986749';
const coats = [coral, '#d99d39', '#317d7c', '#d18887', '#697563', '#f4c08d'];
const faces = ['#8e583f', '#bf8b61', '#d7aa83', '#9d6451'];

export function mountWorld(host, { onSelect } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFShadowMap;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  const canvas = renderer.domElement;
  canvas.style.cssText = 'display:block;width:100%;height:100%;';
  canvas.setAttribute('aria-hidden', 'true');
  host.append(canvas);
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-8,8,5,-5,.1,100);
  const sun = new THREE.DirectionalLight('#fff1cf', 2.05);
  sun.position.set(-5, 9, 6);
  sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-8,right:8,top:7,bottom:-7,near:.5,far:29});
  sun.shadow.normalBias=.014;sun.shadow.bias=-.00020;
  scene.add(sun, new THREE.HemisphereLight('#e6f2f6','#ad9475',1.38));
  const shape = new THREE.Shape();
  shape.moveTo(-.5,0); shape.lineTo(-.5,1.5); shape.lineTo(.5,1.5); shape.lineTo(.5,0);
  shape.lineTo(.36,0); shape.lineTo(.36,.70); shape.bezierCurveTo(.36,.98,.19,1.1,0,1.24);
  shape.bezierCurveTo(-.19,1.1,-.36,.98,-.36,.70); shape.lineTo(-.36,0); shape.closePath();
  const forms = {
    box: new THREE.BoxGeometry(1,1,1), pill: new THREE.SphereGeometry(.5,12,8),
    drum: new THREE.CylinderGeometry(.5,.5,1,12), taper: new THREE.CylinderGeometry(.36,.50,1,12),
    arch: new THREE.ExtrudeGeometry(shape,{depth:1, bevelEnabled:false,curveSegments:10})
  };
  const palette = new THREE.MeshStandardMaterial({roughness:.73,metalness:.025});
  const batches = new Map(), meshes = [], poses = new THREE.Object3D();
  let shift=null;
  let animation=0;
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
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

  // Feathered contact below the plinth keeps the model anchored in the page.
  const shadowPaper=document.createElement('canvas');shadowPaper.width=256;shadowPaper.height=256;
  const shade=shadowPaper.getContext('2d');
  const grad=shade.createRadialGradient(128,128,38,128,128,127);
  grad.addColorStop(0,'rgba(63,52,33,.42)');grad.addColorStop(.52,'rgba(69,61,42,.26)');grad.addColorStop(1,'rgba(78,58,36,0)');
  shade.fillStyle=grad;shade.fillRect(0,0,256,256);
  const shadowMap=new THREE.CanvasTexture(shadowPaper), shadowMat=new THREE.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false,toneMapped:false});
  const shadowPlane=new THREE.PlaneGeometry(18.5,11.4);
  const shadow=new THREE.Mesh(shadowPlane,shadowMat);shadow.position.set(.25,-.465,.3);shadow.rotation.x=-Math.PI/2;scene.add(shadow);
  // The stepped plinth and veranda are built at the scale of the people.
  box(0,-.30,0,12.3,.30,6.55,ink);
  box(0,-.13,0,12.42,.12,6.69,brass);
  box(0,-.05,0,12.50,.14,6.77,cream);
  for(let i=0;i<12;i++) for(let j=0;j<7;j++)
    box(-5.66+i*1.03,.029,-2.88+j*.96,1.019,.02,.949,((i+j)%2)?'#ead4b8':'#f5dfc1');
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
    ctx.font='bold '+Math.floor(paper.height*.60)+'px Arial, sans-serif';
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
    label('0'+i,x-.66,1.43,-1.106,.46,.33,ink,cream);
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
  let model={stage:'normal',waiting:3,interrupted:false,lanes:1};
  let oldPlaces=[];
  function dynamic(){
    cancelAnimationFrame(animation);transitions.length=0;
    const newPlaces=[];
    for(const mesh of meshes.splice(fixedCount)){scene.remove(mesh);mesh.dispose();}
    const count=Math.max(0,Math.min(36,Math.round(Number(model.waiting)||0)));
    // The painted hatch follows only the occupied length of each public route.
    function markOverlap(left,right,near,far,color) {
      box((left+right)/2,.111,(near+far)/2,right-left,.009,far-near,'#f6dcb0');
      box((left+right)/2,.119,near,right-left,.008,.038,color);
      box((left+right)/2,.119,far,right-left,.008,.038,color);
      box(left,.119,(near+far)/2,.038,.008,far-near,color);
      box(right,.119,(near+far)/2,.038,.008,far-near,color);
      for(let x=left-(far-near);x<right;x+=.24) {
        const start=Math.max(0,left-x),end=Math.min(far-near,right-x);
        if(end-start<.05)continue;
        const mid=(start+end)/2;
        box(x+mid,.117,near+mid,(end-start)*Math.SQRT2,.007,.049,color,0,-Math.PI/4);
      }
    }
    if (!model.interrupted && count>5) {
      const inPassage=Math.min(count-5,3);
      markOverlap(.55-inPassage*.54-.28,.30,1.13,2.18,'#ba622d');
      if(count>8){
        const inDoor=count-8;
        markOverlap(-1.66-Math.min(inDoor-1,5)*.50-.27,-1.38,
          Math.max(-.68,1.14-Math.floor((inDoor-1)/6)*.53),2.18,'#b84b30');
      }
      for(let k=0;k<7;k++) box(1.15-k*.100,.117,-.14+k*.195,.044,.009,.13,'#4b7765',0,-.45);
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
      if(i>=5&&!model.interrupted){
        const marked=i>=8?'#d3583c':'#de9733';
        drum(xx,.126,z,.56,.012,.51,marked);
        drum(xx,.135,z,.43,.011,.39,'#f1d9b8');
      }
      person(xx,z,i);newPlaces.push({x:xx,z});shift=null;
    }
    oldPlaces=newPlaces;
    if(model.lanes>1)person(3.53,-1.63,2,true);
    const mark=model.interrupted?'#8b8780':count>5?coral:jade;
    // A thin bollard light beside the till shows which counter is open.
    for(const [n,x] of [[1,.90],[2,3.57]]){
      const lamp=model.interrupted?'#aaa390':n<=model.lanes?'#8ad48c':'#a19c8c';
      box(x-.66,1.65,-1.16,.41,.06,.09,lamp);
    }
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
  let current=[...views.overview],flight=0;
  function incidentShot(){
    // On short phone displays the left callout occupies the first third of the frame.
    return host.clientWidth<320 ? [.12,1.20,.34,2.30,-.54] : [.63,.70,.34,2.30,-.54];
  }
  function activeShot(){
    if(view!=='incident'||host.clientWidth>640)return current;
    // Look diagonally from the entrance: both tills and the public threshold stay
    // in the same frame throughout dispatch, even on a 320px portrait display.
    return incidentShot();
  }
  function draw(){
    const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;
    renderer.setSize(w,h,false);
    const aspect=w/h, half=Math.max(4.16,7.53/aspect);
    camera.left=-half*aspect;camera.right=half*aspect;camera.top=half;camera.bottom=-half;
    const shot=activeShot();
    const target=new THREE.Vector3(shot[0],shot[1],shot[2]);
    let az=shot[4]+angle, distance=20, elevation=11.3;
    camera.zoom=shot[3];
    /*CAMERA*/
    camera.position.set(target.x+Math.sin(az)*distance,target.y+elevation,target.z+Math.cos(az)*distance);
    camera.lookAt(target);camera.updateProjectionMatrix();renderer.render(scene,camera);
    if(!model.interrupted){
      const count=Math.max(0,Number(model.waiting)||0);
      const zone=count>8?'entrance':'passage';
      const occupant=count>8?oldPlaces[8]:count>5?oldPlaces[5]:null;
      const anchor=occupant ? new THREE.Vector3(occupant.x,1.04,occupant.z) : new THREE.Vector3(-.53,.14,1.58);
      anchor.project(camera);
      host.dataset.cueZone=zone;
      host.dataset.cueX=String((anchor.x+1)/2);
      host.dataset.cueY=String((1-anchor.y)/2);
      host.dispatchEvent(new Event('floorprojection'));
    }else{
      delete host.dataset.cueZone;delete host.dataset.cueX;delete host.dataset.cueY;
    }
  }
  const observer=new ResizeObserver(draw);observer.observe(host);
  function setView(next){
    const origin=[...activeShot()];
    view=next==='incident'?'incident':Object.hasOwn(views,next)?next:'overview';
    const end=view==='incident'?(host.clientWidth<=640?incidentShot():views.overview):views[view];
    cancelAnimationFrame(flight);
    if(view==='incident'){current=[...end];draw();return;}
    if(motion.matches){current=[...end];draw();return;}
    const start=performance.now();
    function glide(now){
      const t=Math.min(1,(now-start)/480),p=t*t*(3-2*t);
      current=origin.map((n,i)=>n+(end[i]-n)*p);draw();
      if(t<1)flight=requestAnimationFrame(glide);
    }
    flight=requestAnimationFrame(glide);
  }
  const ray=new THREE.Raycaster(),ground=new THREE.Plane(new THREE.Vector3(0,1,0),-.12),point=new THREE.Vector3();
  let pointer=null;
  function begin(event){if(event.button!==0)return; pointer={id:event.pointerId,x:event.clientX,y:event.clientY,angle};}
  function move(event){
    if(!pointer||event.pointerId!==pointer.id||event.pointerType==='touch')return;
    const dx=event.clientX-pointer.x;
    if(Math.abs(dx)<5)return;
    angle=THREE.MathUtils.clamp(pointer.angle+dx/host.clientWidth*1.7,-.65,.65);draw();
  }
  function end(event){
    if(!pointer||pointer.id!==event.pointerId)return;
    const travel=Math.hypot(event.clientX-pointer.x,event.clientY-pointer.y);pointer=null;
    if(travel>8)return;
    const rect=canvas.getBoundingClientRect(),x=(event.clientX-rect.left)/rect.width,y=(event.clientY-rect.top)/rect.height;
    ray.setFromCamera(new THREE.Vector2(x*2-1,1-y*2),camera);
    if(!ray.ray.intersectPlane(ground,point)||Math.abs(point.x)>6.3||Math.abs(point.z)>3.5)return;
    const chosen=point.x<-1.34&&point.z>.75?'entrance':point.z>1.0?'passage':'checkout';
    const next=view===chosen?'overview':chosen;setView(next);onSelect?.(next);
  }
  function cancel(){pointer=null;}
  canvas.style.cursor='grab';canvas.style.touchAction='pan-y';
  canvas.addEventListener('pointerdown',begin);canvas.addEventListener('pointermove',move);
  canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',cancel);canvas.addEventListener('pointerleave',cancel);

  function update(next){
    model={...model,...next};dynamic();
    if(!transitions.length){draw();return;}
    const start=performance.now();
    function walk(now){
      let done=true;
      for(const {mesh,i,x,z,offset} of transitions){
        const t=Math.max(0,Math.min(1,(now-start-offset[2]*12)/840));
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
  function dispose(){
    observer.disconnect();cancelAnimationFrame(animation);
    shadowPlane.dispose();shadowMat.dispose();shadowMap.dispose();
    printed.flat().forEach(resource=>resource.dispose());
    cancelAnimationFrame(flight);
    canvas.removeEventListener('pointerdown',begin);canvas.removeEventListener('pointermove',move);
    canvas.removeEventListener('pointerup',end);canvas.removeEventListener('pointercancel',cancel);canvas.removeEventListener('pointerleave',cancel);
    for(const mesh of meshes)mesh.dispose();
    for(const geo of Object.values(forms))geo.dispose();
    palette.dispose();renderer.dispose();canvas.remove();
  }
  update(model);
  return {update,dispose,setView};
}

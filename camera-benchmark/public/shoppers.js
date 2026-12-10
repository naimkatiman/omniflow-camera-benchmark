// Each pose is authored in shopper-local space; the scene batches each primitive
// with its existing geometry and retains the parent queue's movement and counts.
// Quiet tones: a coat must never be mistaken for a state colour. Red, amber, orange and
// system blue are left to the floor marks and the staff.
const looks = [
  { top:'#8a3344', lower:'#5a3140', trim:'#e9d3a8', hair:'wrap', dress:true },
  { top:'#b79a63', lower:'#3a4755', trim:'#f4ecd9', hair:'crop', bag:true },
  { top:'#4f6b7d', lower:'#2f3d49', trim:'#d9c3a0', hair:'cap' },
  { top:'#855a78', lower:'#493b58', trim:'#e6cfa6', hair:'bun', dress:true, bag:true },
  { top:'#e9e2d3', lower:'#416859', trim:'#8a5a44', hair:'wave' },
  { top:'#3f8580', lower:'#33566a', trim:'#e6d3a3', hair:'wrap', dress:true },
  { top:'#b98068', lower:'#454c6e', trim:'#efe3c8', hair:'crop', bag:true }
];
const skins = ['#a56f50','#cd9975','#84543b','#ba8363','#d6a784','#9d6449'];

export function drawShopper({part,pill}, x, z, i, staff=false) {
  // Staff are OmniFlow's own colour, with a white collar band, as on the store twin.
  const look=staff?{top:'#2F5BEA',lower:'#1f2a44',trim:'#ffffff',hair:'cap'}:looks[i%looks.length];
  const skin=skins[i%skins.length], hair=i%4===1?'#503b35':'#352b2c', sole='#342e31';
  const height=staff?1.06:[1.07,.99,1.14,1.02,1.10,.97,1.05][i%7];
  const width=staff?.99:[1.03,.93,1.07,.92,1.02,.97,.99][i%7];
  // Head and toes turn toward the tills, the entrance, or the aisle in front of each person.
  const yaw=staff?.05:(i<5?[2.22,2.76,2.04,2.61,2.36][i]:[1.05,1.37,.96,1.78][i%4]);
  const cs=Math.cos(yaw), sn=Math.sin(yaw), base=.143;
  function position(a,b,c) {
    return [x+(a*cs+c*sn)*width,base+b*height,z+(c*cs-a*sn)*width];
  }
  function form(kind,a,b,c,sx,sy,sz,color,spin=0){
    const p=position(a,b,c);part(kind,...p,sx*width,sy*height,sz*width,color,0,yaw+spin);
  }
  // Each limb uses its true pair of joints; sleeves, calves and forearms can bend separately.
  function limb(from,to,thick,color){
    const a=position(...from),b=position(...to);
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
    const length=Math.hypot(dx,dy,dz);
    pill((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,
      thick*width,length+thick*.48,thick*width,color,
      -Math.atan2(dx,Math.hypot(dy,dz)),0,Math.atan2(dz,dy));
  }
  pill(x+.043,.143,z+.046,.31,.012,.22,'#ab9b7c');
  const stride=staff?.015:i%3===0?.076:i%3===1?-.074:.043;
  for(const side of [-1,1]){
    const hip=[side*.069,.42,0],knee=[side*.082,.227,side*stride+.015];
    const ankle=[side*.087,.060,side*stride-.012];
    limb(hip,knee,.111,look.lower);limb(knee,ankle,.084,look.lower);
    form('pill',side*.087,.041,side*stride+.030,.115,.075,.173,sole);
  }
  if(look.dress){
    form('taper',0,.31,-.005,.277,.33,.219,look.lower);
    form('taper',0,.195,-.005,.274,.046,.221,look.trim);
  }
  form('pill',0,.572,0,.275,.321,.196,look.top);
  form('taper',0,.452,0,.248,.166,.192,look.top);
  if(staff){
    form('drum',0,.700,.001,.150,.034,.132,look.trim);
    form('box',.045,.575,.103,.050,.026,.015,look.trim);
  } else if(!look.dress) form('drum',0,.397,0,.229,.031,.182,look.lower);
  form('drum',0,.713,.001,.103,.087,.094,skin);
  for(const side of [-1,1]){
    const shoulder=[side*.119,.660,.002];
    const elbow=[side*.167,.526,side*stride*.60-.014];
    const forward=staff||(!look.bag&&i%3===1&&side===1);
    const hand=[side*(forward?.105:.161),forward?.526:.410,forward?.107:side*stride*.62+.019];
    limb(shoulder,elbow,.110,look.top);
    limb(elbow,hand,.071,look.dress?look.top:skin);
    form('pill',...hand,.069,.078,.071,skin);
    if(look.bag && side===1){
      form('box',.170,.284,hand[2]+.013,.077,.166,.178,look.trim);
      form('box',.17,.376,hand[2]+.014,.026,.066,.090,'#6a4a39');
    }
  }
  form('pill',0,.822,.005,.180,.214,.165,skin);
  if(look.hair==='wrap'){
    form('pill',0,.834,-.030,.205,.229,.173,look.trim);
    form('taper',0,.714,-.050,.220,.187,.166,look.trim);
    form('pill',0,.823,.052,.153,.152,.095,skin);
  } else{
    form('pill',0,.875,-.010,.188,.125,.169,hair);
    form('pill',0,.825,-.058,.164,.128,.092,hair);
    if(look.hair==='bun')form('pill',0,.852,-.117,.119,.122,.110,hair);
    if(look.hair==='wave')form('pill',-.057,.863,.039,.096,.095,.096,hair);
    if(look.hair==='cap')form('drum',0,.914,-.002,.192,.078,.166,staff?'#2448c4':look.lower);
  }
}

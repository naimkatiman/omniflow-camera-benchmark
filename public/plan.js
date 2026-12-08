const views = {
  overview: '0 0 440 252',
  checkout: '122 16 305 176',
  passage: '46 80 319 183',
  entrance: '-20 88 275 158'
};

const queue = [[265,105],[237,105],[208,105],[179,105],[153,115],
  [145,144],[119,153],[92,153],[60,153],[39,154],[26,170],
  [32,190],[53,198],[75,198],[97,199],[119,200]];

function person([x,y], index) {
  const jackets = ['#eac457','#36857c','#cd7653','#8c87a1','#527b62'];
  const skin = ['#d89c72','#9e694a','#c5875d','#98664b'];
  const flip = index < 5 ? -18 : 18;
  return `<g transform="translate(${x} ${y}) rotate(${flip})">
    <ellipse cy="4" rx="9.3" ry="4.3" fill="#4c5144" opacity=".23"/>
    <path d="M-5-1.5q5-6 10 0l2.5 7.5q-7.5 5.9-15 0z" fill="${jackets[index%jackets.length]}" stroke="#3e5147" stroke-width="1.4"/>
    <circle cy="-3.8" r="4.6" fill="${skin[index%skin.length]}" stroke="#51473a" stroke-width="1.3"/>
    <path d="M-3.8-5.1q1.6-6.5 7.3-1.6l.5 2.1q-3.9-2.2-7.8 0z" fill="#453d34"/>
  </g>`;
}

function till(x,n,open) {
  const ink = open ? '#204c41' : '#67695e';
  return `<g transform="translate(${x} 35)">
    <rect x="3" y="5" width="61" height="44" rx="4" fill="#5c6657" opacity=".25"/>
    <rect width="61" height="44" rx="4" fill="${ink}" stroke="#33483f" stroke-width="1.6"/>
    <rect x="3" y="3" width="55" height="25" rx="2" fill="${open ? '#b3c6a2' : '#c4c4ad'}"/>
    <path d="M10 9h18v11H10z" fill="#3d4c44"/><path d="M12 11h13v6H12z" fill="${open ? '#e3edb0' : '#8b9383'}"/>
    <circle cx="46" cy="16" r="4.3" fill="${open ? '#2a664c' : '#787967'}"/>
    <text x="30" y="39" text-anchor="middle" fill="#fcf5dd" font-size="12.5" font-weight="700" letter-spacing=".7">TILL ${n}</text>
  </g>`;
}

function palm(x,y,scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})"><rect x="-13" y="-10" width="26" height="23" rx="3" fill="#8c745b" stroke="#5f634e" stroke-width="1.4"/>
    <g fill="#477157" stroke="#324e3e" stroke-width="1.1"><path d="M0 3Q-23 3-24-9Q-11-14 0 3Z"/><path d="M0 3Q-16-18-8-23Q2-21 0 3Z"/><path d="M0 3Q5-22 17-20Q16-8 0 3Z"/><path d="M0 3Q17-11 25-2Q17 8 0 3Z"/><path d="M0 3Q18 8 17 16Q4 18 0 3Z"/><path d="M0 3Q-2 21-11 18Q-12 8 0 3Z"/></g><circle r="3.5" cy="2" fill="#91a06a"/></g>`;
}

function shade(x,width) {
  let stripes = '';
  for(let col=0;col<width;col+=10) {
    stripes+=`<path d="M${col} 0h7l-3 14h-7z" fill="#bf7755"/>`;
  }
  return `<g transform="translate(${x} 35)"><rect x="-2" y="4" width="${width+3}" height="42" rx="2" fill="#a99773" opacity=".5"/><rect width="${width}" height="39" rx="1" fill="#506454" stroke="#3c5647" stroke-width="1.5"/><path d="M0 0h${width}l-3 14H-3z" fill="#eedab4"/>${stripes}<path d="M2 17h${width-4}" stroke="#b2b193"/><rect x="4" y="22" width="${width-8}" height="9" fill="#849379"/></g>`;
}

const architecture = `
  <defs>
    <pattern id="floor-finish" width="24" height="24" patternUnits="userSpaceOnUse"><rect width="24" height="24" fill="#e9dfc8"/><path d="M0 0h24M0 0v24" fill="none" stroke="#ccbea0" stroke-width="1.2"/><circle cx="12" cy="12" r="1.2" fill="#d9caae"/></pattern>
    <pattern id="paver" width="18" height="14" patternUnits="userSpaceOnUse"><rect width="18" height="14" fill="#d3cfad"/><path d="M0 1h18M9 1v7M0 8h18M0 8v6" fill="none" stroke="#b5b298"/></pattern>
    <pattern id="risk" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#f5c58f"/><path d="m-2 2 4-4m-4 12L10-2m-4 12 4-4" fill="none" stroke="#ae5438" stroke-width="1.45"/></pattern>
  </defs>
  <path d="M12 129h32V21h377v199H45v-38H12z" fill="#183e32" opacity=".3" transform="translate(1 6)"/>
  <path d="M12 124h32V17h377v199H44v-37H12z" fill="url(#floor-finish)" stroke="#53614d" stroke-width="2"/>
  <path d="M15 129h122v48H15z" fill="url(#paver)"/>
  <path d="M54 126h354v52H54z" fill="#d9d7b9"/>
  <path d="M60 128h345M60 176h345" stroke="#a6a789" stroke-width="2" stroke-dasharray="5 4"/>
  <path d="M45 123V18h376v198H45v-36" fill="none" stroke="#3e5645" stroke-width="7"/>
  <path d="M45 123V18h376v198H45v-36" fill="none" stroke="#b0b89a" stroke-width="3.4"/>
  <path d="M45 126h12v5H45m0 45h12v5H45" fill="#344d40"/>
  <path d="M46 130h22a22 22 0 0 1-22 22m0 24h22a22 22 0 0 0-22-22" stroke="#76785e" stroke-width="1.2" fill="none"/>
  <path d="M54 87h101m25-57v46m28-48v48" stroke="#95a18a" stroke-width="2"/>
  ${shade(60,46)}${shade(116,42)}${palm(192,49,.67)}
  <path d="M167 122V95h94m23-5v25m21-26v24" fill="none" stroke="#8c8164" stroke-width="2.2" stroke-linecap="round"/>
  <g fill="#8c8164"><circle cx="167" cy="122" r="2.6"/><circle cx="167" cy="95" r="2.6"/><circle cx="261" cy="95" r="2.6"/><circle cx="284" cy="90" r="2.6"/><circle cx="284" cy="115" r="2.6"/></g>
  <path d="M248 190h124v13H248z" fill="#aba185" stroke="#797f67"/><path d="M254 194h111m-111 4h111" stroke="#d9c8a5"/>
  ${palm(392,193,.63)}
`;

export function renderFloorPlan(host, { waiting, interrupted, lanes }, view) {
  const spill = !interrupted && waiting>5;
  const entry = !interrupted && waiting>8;
  const state = interrupted ? 'stale' : entry ? 'entrance' : spill ? 'walkway' : 'clear';
  const message = interrupted ? 'Reading unavailable' : spill ? 'Walkway blocked' : 'Walkway clear';
  const people = interrupted ? '' : queue.slice(0,waiting).map(person).join('');
  const passageHatch = spill ? '<rect data-hatch="passage" x="78" y="134" width="82" height="35" rx="6" fill="url(#risk)" stroke="#9c5136"/>' : '';
  const doorHatch = entry ? '<rect data-hatch="entrance" x="47" y="134" width="27" height="35" rx="2" fill="url(#risk)" stroke="#9c5136"/>' : '';
  const guide = interrupted ? '#777d71' : spill ? '#ae623e' : '#27705a';
  const arrow = interrupted ? '' : `<g fill="none" stroke="${guide}" stroke-width="3.3" stroke-linecap="round" stroke-linejoin="round"><path d="M166 152h77m-7-6 7 6-7 6M268 152h87m-7-6 7 6-7 6"/>${spill ? '' : '<path d="M38 152h99m-7-6 7 6-7 6"/>'}</g>`;
  host.innerHTML = `<svg data-floor-plan="${state}" xmlns="http://www.w3.org/2000/svg" viewBox="${views[view] || views.overview}" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" font-family="Arial,Helvetica,sans-serif">
    <title>Raya concourse floor plan</title><desc>${message}. ${interrupted ? 'Current people count unknown.' : waiting+' waiting, '+lanes+' staffed lanes.'}</desc>
    ${architecture}${till(237,'01',true)}${till(323,'02',lanes===2)}
    ${passageHatch}${doorHatch}
    <path d="M43 153h81l29-9v-32l25-7h87l13-20" stroke="${interrupted?'#aaa48e':'#9a8d70'}" fill="none" stroke-width="1.4" stroke-dasharray="3 3"/>
    ${arrow}${people}
    <g fill="#385449" font-family="Arial,Helvetica,sans-serif" font-size="14" font-weight="700" letter-spacing=".65"><text x="61" y="198">ENTRY</text><text x="246" y="171">WALKWAY</text></g>
    ${interrupted ? '<g transform="translate(151 144)"><rect width="134" height="22" rx="11" fill="#535f55"/><text x="67" y="15" fill="#fff7e3" text-anchor="middle" font-size="12" font-weight="700">Reading unavailable</text></g>' : ''}
    <circle data-plan-anchor="entrance" cx="60" cy="153" r=".1" fill="transparent"/><circle data-plan-anchor="passage" cx="${spill?'119':'211'}" cy="153" r=".1" fill="transparent"/><circle data-plan-anchor="checkout" cx="266" cy="105" r=".1" fill="transparent"/>
  </svg>`;
}

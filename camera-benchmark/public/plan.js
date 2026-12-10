// The drawn floor plan: the whole page when WebGL is missing, the plan view when it is not,
// and the picture on the shift card. Scenery keeps the arcade's colours; anything that reports
// crowd state uses the store twin's tokens and shapes.
const views = {
  overview: '0 0 440 252',
  checkout: '122 16 305 176',
  passage: '46 80 319 183',
  entrance: '-20 88 275 158'
};
const token = {ink: '#14171C', soft: '#5B6472', faint: '#9AA2AE', line: '#DDE1E6', paper: '#F4F5F7', model: '#FBFBFC', floor: '#E9EBEE',
  system: '#2F5BEA', clear: '#1E9E6A', building: '#F2A900', spilling: '#F26A1B', blocked: '#E5352B', uncertain: '#8A93A0'};

// The five state shapes, as in the shell: state is never colour alone.
const shapes = {
  clear: '<circle cx="8" cy="8" r="7" fill="#1E9E6A"/><path d="M4.7 8.2l2.3 2.2 4.3-4.7" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  building: '<path d="M8 2.2l6.2 10.9H1.8z" fill="#F2A900" stroke="#F2A900" stroke-width="2" stroke-linejoin="round"/><path d="M8 6v3.4" stroke="#14171C" stroke-width="1.7" stroke-linecap="round"/><circle cx="8" cy="11.6" r="0.95" fill="#14171C"/>',
  spilling: '<path d="M8 1.6L14.4 8 8 14.4 1.6 8z" fill="#F26A1B" stroke="#F26A1B" stroke-width="1.6" stroke-linejoin="round"/><path d="M5.4 8h5.2M8.4 5.8L10.6 8l-2.2 2.2" fill="none" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
  blocked: '<path d="M5.1 1h5.8L15 5.1v5.8L10.9 15H5.1L1 10.9V5.1z" fill="#E5352B"/><rect x="4.2" y="6.7" width="7.6" height="2.6" rx="1" fill="#FFFFFF"/>',
  uncertain: '<circle cx="8" cy="8" r="7" fill="#FFFFFF"/><circle cx="8" cy="8" r="6.4" fill="url(#of-hatch)" stroke="#8A93A0" stroke-width="1.2"/><path d="M6.1 6.3a2 2 0 113.1 1.6c-.7.5-1.2.9-1.2 1.7" fill="none" stroke="#14171C" stroke-width="1.6" stroke-linecap="round"/><circle cx="8" cy="11.9" r="0.95" fill="#14171C"/>'
};
export function glyph(kind) {
  return `<svg class="of-glyph" viewBox="0 0 16 16" aria-hidden="true" focusable="false">${shapes[kind] || shapes.uncertain}</svg>`;
}

const queue = [[265,105],[237,105],[208,105],[179,105],[153,115],
  [145,144],[119,153],[92,153],[60,153],[39,154],[26,170],
  [32,190],[53,198],[75,198],[97,199],[119,200]];
const tones = ['#14171C','#3a4250','#5B6472','#262b34'];

// An anonymous pawn, as on the store twin: a head and shoulders in an ink tone.
function pawn(colour) {
  return `<circle cy="-4.6" r="3.3" fill="${colour}"/><path d="M-6 6a6 6.3 0 0 1 12 0z" fill="${colour}"/>`;
}

// A person and the disc they stand on. Amber is waiting, red is standing in a public route.
function person([x,y], index) {
  const disc = index < 5 ? token.building : token.blocked;
  return `<g transform="translate(${x} ${y})">
    <circle r="10.4" fill="${disc}" opacity=".2"/><circle r="10.4" fill="none" stroke="${disc}" stroke-width="1.6"/>
    ${pawn(tones[index%tones.length])}
  </g>`;
}

// A till: a white counter with an ink top, its number, the light bar and whoever staffs it.
function till(x, n, open, opened, unknown) {
  const lamp = unknown ? token.uncertain : !open ? '#4d5a5a' : opened ? token.system : '#FFFFFF';
  return `<g transform="translate(${x} 35)">
    <rect x="2" y="4" width="61" height="44" rx="6" fill="${token.ink}" opacity=".10"/>
    <rect width="61" height="44" rx="6" fill="${token.model}" stroke="${token.ink}" stroke-width="1.4"/>
    <rect x="5" y="5" width="51" height="20" rx="3" fill="${open ? token.ink : token.faint}"/>
    <rect x="9" y="9" width="17" height="12" rx="2" fill="${open ? '#f1f3f6' : '#d5d9df'}"/>
    <rect x="31" y="12.5" width="21" height="5" rx="2.5" fill="${lamp}" stroke="${token.model}" stroke-opacity=".5" stroke-width=".6"/>
    <text x="30.5" y="39.5" text-anchor="middle" fill="${open ? token.ink : token.faint}" font-size="13" font-weight="700">${n}</text>
    ${open ? `<g transform="translate(30.5 -10)">${pawn(unknown ? token.uncertain : token.system)}<path d="M-3.4 1.7h6.8" stroke="#FFFFFF" stroke-width="1.3" stroke-linecap="round"/></g>` : ''}
  </g>`;
}

function palm(x,y,scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})"><rect x="-13" y="-10" width="26" height="23" rx="4" fill="#986749" stroke="${token.ink}" stroke-opacity=".3" stroke-width="1.2"/>
    <g fill="#3f8a6a" stroke="#1f5c47" stroke-width="1"><path d="M0 3Q-23 3-24-9Q-11-14 0 3Z"/><path d="M0 3Q-16-18-8-23Q2-21 0 3Z"/><path d="M0 3Q5-22 17-20Q16-8 0 3Z"/><path d="M0 3Q17-11 25-2Q17 8 0 3Z"/><path d="M0 3Q18 8 17 16Q4 18 0 3Z"/><path d="M0 3Q-2 21-11 18Q-12 8 0 3Z"/></g><circle r="3.5" cy="2" fill="#7ca36b"/></g>`;
}

// A shop bay seen from above: its striped awning over the counter.
function shade(x,width,colour) {
  let stripes = '';
  for(let col=0;col<width;col+=10) stripes+=`<rect x="${col}" y="0" width="5" height="17" fill="${colour}"/>`;
  return `<g transform="translate(${x} 35)"><rect x="1.5" y="3" width="${width}" height="40" rx="4" fill="${token.ink}" opacity=".10"/><rect width="${width}" height="39" rx="4" fill="${token.model}" stroke="${token.ink}" stroke-width="1.2"/><clipPath id="awning-${x}"><rect x="1" y="1" width="${width-2}" height="17" rx="3"/></clipPath><g clip-path="url(#awning-${x})"><rect width="${width}" height="18" fill="#fbf3e4"/>${stripes}</g><path d="M1 18h${width-2}" stroke="${token.ink}" stroke-opacity=".35"/><rect x="5" y="23" width="${width-10}" height="10" rx="2" fill="${token.floor}"/></g>`;
}

const architecture = `
  <defs>
    <pattern id="floor-finish" width="24" height="24" patternUnits="userSpaceOnUse"><rect width="24" height="24" fill="${token.model}"/><path d="M0 0h24M0 0v24" fill="none" stroke="${token.floor}" stroke-width="1.4"/></pattern>
    <pattern id="risk" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="#fde9e6"/><rect width="3.6" height="8" fill="${token.blocked}"/></pattern>
    <pattern id="unknown" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#eef0f3"/><rect width="1.6" height="6" fill="${token.uncertain}"/></pattern>
  </defs>
  <path d="M12 124h32V17h377v199H44v-37H12z" fill="${token.ink}" opacity=".10" transform="translate(2 7)"/>
  <path d="M12 124h32V17h377v199H44v-37H12z" fill="url(#floor-finish)"/>
  <path d="M15 127h30v49H15z" fill="#f3e6c9"/>
  <path d="M46 126h372v52H46z" fill="#dcebe3"/>
  <path d="M46 126h372M46 178h372" stroke="#237d6f" stroke-width="1.6"/>
  <g fill="none" stroke="#237d6f" stroke-opacity=".55" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M190 147l5 5-5 5M272 147l5 5-5 5M354 147l5 5-5 5M108 147l5 5-5 5"/></g>
  <path d="M45 123V18h376v198H45v-36" fill="none" stroke="${token.ink}" stroke-width="3" stroke-linejoin="round"/>
  <path d="M45 123h-33v57h33" fill="none" stroke="${token.ink}" stroke-width="1.4" stroke-dasharray="3 3"/>
  <path d="M40 127v49" stroke="#D9A441" stroke-width="4" stroke-linecap="round"/>
  ${shade(60,46,'#237d6f')}${shade(116,42,'#c56549')}${palm(192,49,.67)}
  <path d="M167 122V95h94m23-5v25m21-26v24" fill="none" stroke="${token.ink}" stroke-width="1.6" stroke-linecap="round"/>
  <g fill="#D9A441" stroke="${token.ink}" stroke-width="1"><circle cx="167" cy="122" r="2.8"/><circle cx="167" cy="95" r="2.8"/><circle cx="261" cy="95" r="2.8"/><circle cx="284" cy="90" r="2.8"/><circle cx="284" cy="115" r="2.8"/><circle cx="305" cy="89" r="2.8"/><circle cx="305" cy="113" r="2.8"/></g>
  <rect x="248" y="190" width="124" height="13" rx="4" fill="${token.model}" stroke="${token.ink}" stroke-width="1.2"/><path d="M256 196.5h108" stroke="${token.line}" stroke-width="2" stroke-linecap="round"/>
  ${palm(392,193,.63)}
`;

export function renderFloorPlan(host, { waiting, interrupted, lanes }, view) {
  const spill = !interrupted && waiting>5;
  const entry = !interrupted && waiting>8;
  const state = interrupted ? 'stale' : entry ? 'entrance' : spill ? 'walkway' : 'clear';
  const message = interrupted ? 'Reading unavailable' : spill ? 'Walkway blocked' : 'Walkway clear';
  const people = interrupted ? '' : queue.slice(0,waiting).map(person).join('');
  const passageHatch = spill ? `<rect data-hatch="passage" x="78" y="131" width="82" height="42" rx="3" fill="url(#risk)" stroke="${token.blocked}" stroke-width="2"/>` : '';
  const doorHatch = entry ? `<rect data-hatch="entrance" x="17" y="131" width="57" height="42" rx="3" fill="url(#risk)" stroke="${token.blocked}" stroke-width="2"/>` : '';
  const lostHatch = interrupted ? `<rect data-hatch="unknown" x="17" y="131" width="143" height="42" rx="3" fill="url(#unknown)" stroke="${token.uncertain}" stroke-width="1.6"/><g transform="translate(88.5 152)"><circle r="9" fill="#FFFFFF" stroke="${token.uncertain}" stroke-width="1.4"/><path d="M-2.4-2.3a2.5 2.5 0 113.9 2c-.9.6-1.5 1.1-1.5 2.1" fill="none" stroke="${token.ink}" stroke-width="1.8" stroke-linecap="round"/><circle cy="4.8" r="1.1" fill="${token.ink}"/></g>` : '';
  host.innerHTML = `<svg data-floor-plan="${state}" xmlns="http://www.w3.org/2000/svg" viewBox="${views[view] || views.overview}" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" font-family="'Plus Jakarta Sans Variable','Plus Jakarta Sans',system-ui,sans-serif">
    <title>Raya concourse floor plan</title><desc>${message}. ${interrupted ? 'Current people count unknown.' : waiting+' waiting, '+lanes+' staffed lanes.'}</desc>
    ${architecture}${till(237,'1',true,false,interrupted)}${till(323,'2',lanes===2,true,interrupted)}
    ${passageHatch}${doorHatch}${lostHatch}
    <path d="M43 153h81l29-9v-32l25-7h87l13-20" stroke="${interrupted ? token.uncertain : spill ? token.spilling : token.faint}" fill="none" stroke-width="1.6" stroke-dasharray="3 4" stroke-linecap="round"/>
    ${people}
    <g fill="none" stroke="${token.soft}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><g transform="translate(20 184) scale(.5)"><path d="M10 21H2"/><path d="M10 3H7a2 2 0 0 0-2 2v16"/><path d="M14 12h.01"/><path d="M19 21V5a2 2 0 0 0-1.675-1.974l-6.163-1.013A1 1 0 0 0 10 3v18a1 1 0 0 0 1.124.992z"/><path d="M22 21h-3"/></g><g transform="translate(398 146) scale(.5)"><path d="M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0"/><path d="M20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0"/><path d="M16 17h4"/><path d="M4 13h4"/></g></g>
    <circle data-plan-anchor="entrance" cx="${entry?'60':'45'}" cy="153" r=".1" fill="transparent"/><circle data-plan-anchor="passage" cx="${spill?'119':'211'}" cy="153" r=".1" fill="transparent"/><circle data-plan-anchor="checkout" cx="266" cy="${waiting>0&&!interrupted?'105':'82'}" r=".1" fill="transparent"/>
  </svg>`;
}

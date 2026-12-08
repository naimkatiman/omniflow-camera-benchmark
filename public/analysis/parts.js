/* Icons, state glyphs and the small DOM builders the analysis page draws with. Icon paths are Lucide's, as in the twin. */

const SVG_NS = 'http://www.w3.org/2000/svg'

export const ICON = Object.freeze({
  // The three options carry the icons the twin gives the same actions.
  baseline: '<circle cx="12" cy="12" r="10"/><line x1="9" x2="15" y1="15" y2="9"/>',
  extra_counter: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M8 12h8"/><path d="M12 8v8"/>',
  redirect: '<path d="M9 5h8.5a1 1 0 0 1 0 7h-11a1 1 0 0 0 0 7H15"/><circle cx="18" cy="19" r="3"/><circle cx="6" cy="5" r="3"/>',
  camera: '<path d="M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z"/><circle cx="12" cy="13" r="3"/>',
  peak: '<path d="M16 7h6v6"/><path d="m22 7-8.5 8.5-5-5L2 17"/>',
  share: '<line x1="19" x2="5" y1="5" y2="19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
  demand: '<path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M14 15H9v-5"/><path d="M16 3h5v5"/><path d="M21 3 9 15"/>',
  people: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><path d="M16 3.128a4 4 0 0 1 0 7.744"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><circle cx="9" cy="7" r="4"/>',
  wait: '<path d="M5 22h14"/><path d="M5 2h14"/><path d="M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22"/><path d="M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2"/>',
  width: '<path d="m18 8 4 4-4 4"/><path d="M2 12h20"/><path d="m6 8-4 4 4 4"/>',
  speed: '<path d="M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0"/><path d="M20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0"/><path d="M16 17h4"/><path d="M4 13h4"/>',
  density: '<path d="M12 3v18"/><path d="M3 12h18"/><rect x="3" y="3" width="18" height="18" rx="2"/>',
  served: '<path d="M16 10a4 4 0 0 1-8 0"/><path d="M3.103 6.034h17.794"/><path d="M3.4 5.467a2 2 0 0 0-.4 1.2V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.667a2 2 0 0 0-.4-1.2l-2-2.667A2 2 0 0 0 17 2H7a2 2 0 0 0-1.6.8z"/>',
  crossing: '<path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/>',
  zone: '<path d="M5 21a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2"/><path d="M9 21h1"/><path d="M14 21h1"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
})

/** The crowd-state shapes, exactly as the shell demo draws them: state is never colour alone. */
const GLYPH = Object.freeze({
  clear: '<circle cx="8" cy="8" r="7" fill="#1E9E6A"/><path d="M4.7 8.2l2.3 2.2 4.3-4.7" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  spilling: '<path d="M8 1.6L14.4 8 8 14.4 1.6 8z" fill="#F26A1B" stroke="#F26A1B" stroke-width="1.6" stroke-linejoin="round"/><path d="M5.4 8h5.2M8.4 5.8L10.6 8l-2.2 2.2" fill="none" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
  blocked: '<path d="M5.1 1h5.8L15 5.1v5.8L10.9 15H5.1L1 10.9V5.1z" fill="#E5352B"/><rect x="4.2" y="6.7" width="7.6" height="2.6" rx="1" fill="#FFFFFF"/>',
})

/** h('div', { class: 'x', 'aria-label': 'y' }, child, 'text') */
export function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag)
  for (const [key, value] of Object.entries(attrs)) {
    if (value === false || value === null || value === undefined) continue
    node.setAttribute(key, value === true ? '' : String(value))
  }
  node.append(...children.filter((child) => child !== null && child !== undefined && child !== false))
  return node
}

function svg(viewBox, cls, inner, attrs = {}) {
  const node = document.createElementNS(SVG_NS, 'svg')
  node.setAttribute('viewBox', viewBox)
  node.setAttribute('class', cls)
  node.setAttribute('focusable', 'false')
  if (!('role' in attrs)) node.setAttribute('aria-hidden', 'true')
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value)
  node.innerHTML = inner
  return node
}

export const icon = (name, size = '') => svg('0 0 24 24', `of-ico${size ? ` of-ico--${size}` : ''}`, ICON[name])
export const glyph = (state) => svg('0 0 16 16', 'of-glyph', GLYPH[state])
export const setGlyph = (node, state) => { node.innerHTML = GLYPH[state] }

/** The 10 px provenance mark after a label: a dashed ring for simulated, a solid disc for measured. */
export function mark(kind) {
  const measured = kind === 'measured'
  return svg('0 0 10 10', measured ? 'of-measuredmark' : 'of-simmark', '<circle cx="5" cy="5" r="3.6"/>', { role: 'img', 'aria-label': measured ? 'measured' : 'simulated' })
}

/** Count over capacity, the twin's ring: an arc in the state colour, and a thinner second lap past capacity. */
export function ring(size = 40) {
  const stroke = 4, lap = 2
  const r = size / 2 - lap - 3 - stroke / 2
  const rOver = r + stroke / 2 + 2 + lap / 2
  const node = svg(`0 0 ${size} ${size}`, 'an-ring', `<g transform="rotate(-90 ${size / 2} ${size / 2})" fill="none" stroke-linecap="round"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" stroke="var(--line)" stroke-width="${stroke}"/><circle class="an-ring__arc" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke="var(--state)" stroke-width="${stroke}"/><circle class="an-ring__arc" cx="${size / 2}" cy="${size / 2}" r="${rOver}" stroke="var(--state)" stroke-width="${lap}"/></g>`)
  const [arc, over] = node.querySelectorAll('.an-ring__arc')
  const c = 2 * Math.PI * r, cOver = 2 * Math.PI * rOver
  return {
    node,
    set(count, capacity) {
      const fill = Math.min(1, Math.max(0, count / capacity))
      const extra = Math.min(1, Math.max(0, (count - capacity) / capacity))
      arc.setAttribute('stroke-dasharray', `${c * fill} ${c}`)
      arc.style.opacity = fill > 0.001 ? '1' : '0'
      over.setAttribute('stroke-dasharray', `${cOver * extra} ${cOver}`)
      over.style.opacity = extra > 0.001 ? '1' : '0'
    },
  }
}

/** Seconds as minutes and seconds, the way the twin writes a wait. */
export function clock(seconds) {
  const whole = Math.round(seconds)
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

/** A radiogroup of buttons: arrow keys move, and the checked one is the only tab stop. */
export function radios(group, onPick) {
  const buttons = () => [...group.querySelectorAll('[role="radio"]')]
  const check = (button, focus) => {
    for (const other of buttons()) {
      const on = other === button
      other.setAttribute('aria-checked', String(on))
      other.tabIndex = on ? 0 : -1
    }
    if (focus) button.focus()
  }
  group.addEventListener('click', (event) => {
    const button = event.target.closest('[role="radio"]')
    if (!button || !group.contains(button)) return
    check(button, false)
    onPick(button)
  })
  group.addEventListener('keydown', (event) => {
    const list = buttons()
    const at = list.indexOf(document.activeElement)
    if (at < 0) return
    const move = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
    const next = event.key === 'Home' ? list[0] : event.key === 'End' ? list[list.length - 1] : move ? list[(at + move + list.length) % list.length] : null
    if (!next) return
    event.preventDefault()
    check(next, true)
    onPick(next)
  })
  return { check: (button) => check(button, false) }
}

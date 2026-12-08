/*
 * <omniflow-switch current="concourse|twin|console|evidence|analysis|trial">
 *
 * The one piece of navigation every OmniFlow page shares: a square button with a grid icon that opens six tiles,
 * one for each page, icon over label, the current page marked. On a phone the tiles rise as a bottom sheet.
 * Keyboard: Enter or Space opens, the arrow keys move, Home and End jump, Escape closes and focus returns to the button.
 *
 * Self-contained: its styles live in its shadow root as a constructed stylesheet, it loads nothing from the network,
 * and it writes no inline style attribute, so it runs under a content security policy of script-src 'self' with no
 * style-src allowance at all. Values are the store twin's (src/theme/tokens.ts, src/ui/styles/chrome.css).
 * This file is kept byte-identical in three places; scripts/check-shell.mjs in the sites repo compares them.
 */

const PAGES = [
  {
    key: 'concourse',
    label: 'Concourse',
    href: 'https://omniflow-camera-benchmark.pages.dev/',
    // lucide: landmark
    icon: '<path d="M10 18v-7"/><path d="M11.119 2.205a2 2 0 0 1 1.762 0l7.84 3.846A.5.5 0 0 1 20.5 7h-17a.5.5 0 0 1-.22-.949z"/><path d="M14 18v-7"/><path d="M18 18v-7"/><path d="M3 22h18"/><path d="M6 18v-7"/>',
  },
  {
    key: 'twin',
    label: 'Store twin',
    href: 'https://omniflow.m-naim.workers.dev/',
    // lucide: store
    icon: '<path d="M15 21v-5a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v5"/><path d="M17.774 10.31a1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.451 0 1.12 1.12 0 0 0-1.548 0 2.5 2.5 0 0 1-3.452 0 1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.77-3.248l2.889-4.184A2 2 0 0 1 7 2h10a2 2 0 0 1 1.653.873l2.895 4.192a2.5 2.5 0 0 1-3.774 3.244"/><path d="M4 10.95V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8.05"/>',
  },
  {
    key: 'console',
    label: 'Console',
    href: 'https://omniflow-camera-benchmark.pages.dev/console',
    // lucide: monitor
    icon: '<rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/>',
  },
  {
    key: 'evidence',
    label: 'Camera evidence',
    href: 'https://omniflow-camera-benchmark.pages.dev/benchmark',
    // lucide: camera
    icon: '<path d="M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z"/><circle cx="12" cy="13" r="3"/>',
  },
  {
    key: 'analysis',
    label: 'Checkout analysis',
    href: 'https://omniflow.m-naim.workers.dev/analysis/',
    // lucide: chart-column
    icon: '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
  },
  {
    key: 'trial',
    label: 'Mobile trial',
    href: 'https://omniflow-live-uplink.m-naim.workers.dev/',
    // lucide: smartphone
    icon: '<rect x="6" y="2" width="12" height="20" rx="2" ry="2"/><path d="M12 18h.01"/>',
  },
]

// lucide: layout-grid
const GRID_ICON = '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>'

const COLUMNS = 3
const SHEET_QUERY = '(max-width: 600px)'
const EDGE = 8

const CSS = `
:host {
  --_paper: #F4F5F7;
  --_ink: #14171C;
  --_ink-soft: #5B6472;
  --_ink-faint: #9AA2AE;
  --_line: #DDE1E6;
  --_card: #FFFFFF;
  --_system: #2F5BEA;
  --_system-soft: #E8EDFD;
  --_ease: cubic-bezier(0.22, 1, 0.36, 1);
  position: relative;
  display: inline-block;
  flex: none;
  vertical-align: top;
  pointer-events: auto;
  font-family: 'Plus Jakarta Sans Variable', 'Plus Jakarta Sans', system-ui, sans-serif;
  font-size: 12px;
  font-weight: 600;
  line-height: 14px;
  letter-spacing: 0;
  color: var(--_ink);
  -webkit-font-smoothing: antialiased;
}
:host([hidden]) {
  display: none;
}
*,
*::before,
*::after {
  box-sizing: border-box;
}
svg {
  display: block;
  flex: none;
  width: 20px;
  height: 20px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.75;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.trigger {
  display: grid;
  place-items: center;
  width: var(--bar, 48px);
  height: var(--bar, 48px);
  margin: 0;
  padding: 0;
  border: 1px solid var(--_line);
  border-radius: 16px;
  background: var(--_card);
  box-shadow: 0 1px 2px rgba(20, 23, 28, 0.06), 0 12px 32px -8px rgba(20, 23, 28, 0.16);
  color: var(--_ink);
  font: inherit;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: border-color 180ms var(--_ease), color 180ms var(--_ease), transform 120ms var(--_ease);
}
.trigger:hover {
  border-color: var(--_ink-faint);
}
.trigger:active {
  transform: scale(0.96);
}
.trigger[aria-expanded='true'] {
  border-color: var(--_system);
  color: var(--_system);
}
.trigger:focus-visible,
.tile:focus-visible {
  outline: 2px solid var(--_system);
  outline-offset: 2px;
}
.layer {
  position: fixed;
  inset: auto;
  z-index: 1000;
  width: max-content;
  height: auto;
  max-width: none;
  max-height: none;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  overflow: visible;
}
.layer:not([data-open]) {
  display: none;
}
.scrim {
  display: none;
}
.panel {
  display: grid;
  grid-template-columns: repeat(3, 120px);
  gap: 4px;
  padding: 8px;
  /* Set here as well as on the host: a host page's own rules can reach the host element, never this panel. */
  font: 600 12px/14px 'Plus Jakarta Sans Variable', 'Plus Jakarta Sans', system-ui, sans-serif;
  letter-spacing: 0;
  border: 1px solid var(--_line);
  border-radius: 16px;
  background: var(--_card);
  box-shadow: 0 2px 4px rgba(20, 23, 28, 0.08), 0 24px 48px -12px rgba(20, 23, 28, 0.22);
  animation: sw-in 240ms var(--_ease) both;
}
.tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  min-width: 0;
  padding: 10px 2px 8px;
  border-radius: 12px;
  color: var(--_ink-soft);
  text-align: center;
  text-decoration: none;
  white-space: nowrap;
  -webkit-tap-highlight-color: transparent;
  transition: color 200ms var(--_ease);
}
.disc {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: var(--_paper);
  color: var(--_ink);
  transition: background-color 200ms var(--_ease), color 200ms var(--_ease), box-shadow 240ms var(--_ease), transform 140ms var(--_ease);
}
.tile:hover {
  color: var(--_ink);
}
.tile:hover .disc {
  background: var(--_line);
}
.tile:active .disc {
  transform: scale(0.94);
}
.tile[aria-current='page'] {
  color: var(--_system);
  font-weight: 700;
}
.tile[aria-current='page'] .disc {
  background: var(--_system);
  color: var(--_card);
  box-shadow: 0 0 0 4px var(--_system-soft), 0 8px 16px -8px var(--_system);
}
.tile:focus-visible {
  outline-offset: -2px;
}
@keyframes sw-in {
  from { opacity: 0; transform: translateY(-6px) scale(0.985); }
  to { opacity: 1; transform: none; }
}
@keyframes sw-up {
  from { transform: translateY(100%); }
  to { transform: none; }
}
@keyframes sw-fade {
  from { opacity: 0; }
  to { opacity: 1; }
}
@media ${SHEET_QUERY} {
  .layer {
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .scrim {
    display: block;
    position: absolute;
    inset: 0;
    background: rgba(20, 23, 28, 0.32);
    touch-action: none;
    animation: sw-fade 200ms var(--_ease) both;
  }
  .panel {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    padding: 0 12px calc(12px + env(safe-area-inset-bottom, 0px));
    border-width: 1px 0 0;
    border-radius: 16px 16px 0 0;
    overscroll-behavior: contain;
    animation-name: sw-up;
    animation-duration: 320ms;
  }
  .panel::before {
    content: '';
    grid-column: 1 / -1;
    justify-self: center;
    width: 36px;
    height: 4px;
    margin: 8px 0 4px;
    border-radius: 999px;
    background: var(--_line);
  }
  .tile {
    padding: 12px 2px 10px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .trigger,
  .tile,
  .disc,
  .panel,
  .scrim {
    animation: none;
    transition: none;
  }
}
`

const svg = (paths) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${paths}</svg>`

const MARKUP = `
<button type="button" class="trigger" part="trigger" aria-label="OmniFlow pages" aria-haspopup="true" aria-expanded="false" aria-controls="layer">${svg(GRID_ICON)}</button>
<div class="layer" id="layer">
  <div class="scrim"></div>
  <nav class="panel" aria-label="OmniFlow pages">
    ${PAGES.map((p) => `<a class="tile" data-key="${p.key}" href="${p.href}"><span class="disc">${svg(p.icon)}</span><span>${p.label}</span></a>`).join('')}
  </nav>
</div>
`

let sharedSheet = null

/** The shadow root's styles as a constructed sheet (exempt from style-src), or a style element where that is unsupported. */
function applyStyles(root) {
  if ('adoptedStyleSheets' in root && typeof CSSStyleSheet === 'function' && 'replaceSync' in CSSStyleSheet.prototype) {
    if (!sharedSheet) {
      sharedSheet = new CSSStyleSheet()
      sharedSheet.replaceSync(CSS)
    }
    root.adoptedStyleSheets = [sharedSheet]
    return
  }
  const style = document.createElement('style')
  style.textContent = CSS
  root.append(style)
}

class OmniflowSwitch extends HTMLElement {
  static get observedAttributes() {
    return ['current']
  }

  constructor() {
    super()
    const root = this.attachShadow({ mode: 'open' })
    applyStyles(root)
    const frame = document.createElement('template')
    frame.innerHTML = MARKUP
    root.append(frame.content)
    this._trigger = root.querySelector('.trigger')
    this._layer = root.querySelector('.layer')
    this._panel = root.querySelector('.panel')
    this._tiles = [...root.querySelectorAll('.tile')]
    this._open = false
    // The top layer keeps the tiles above any card, scene canvas or clipped ancestor on the host page.
    this._topLayer = typeof this._layer.showPopover === 'function'
    if (this._topLayer) this._layer.setAttribute('popover', 'manual')
    this._sheet = window.matchMedia(SHEET_QUERY)

    this._onDocPointer = (e) => {
      if (!e.composedPath().includes(this)) this.close(false)
    }
    // Every key the switcher acts on stops here, so a host page's own shortcuts (the twin gives Space to play
    // and pause and Escape to its panels) do not fire as well.
    this._onDocKey = (e) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      this.close(true)
    }
    this._place = () => this._position()

    this._trigger.addEventListener('click', () => (this._open ? this.close(true) : this.open()))
    this._trigger.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        e.stopPropagation()
        if (e.repeat) return
        if (this._open) this.close(true)
        else this.open()
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        e.stopPropagation()
        this.open(e.key === 'ArrowUp' ? this._tiles.length - 1 : undefined)
      }
    })
    // A button's own Space press lands on keyup: it was handled on keydown above.
    this._trigger.addEventListener('keyup', (e) => {
      if (e.key !== ' ') return
      e.preventDefault()
      e.stopPropagation()
    })
    this._panel.addEventListener('keydown', (e) => this._onPanelKey(e))
    this._panel.addEventListener('click', (e) => {
      const tile = e.target.closest('.tile')
      if (!tile) return
      // Already here: close instead of reloading the page.
      if (tile.getAttribute('aria-current') === 'page') e.preventDefault()
      this.close(true)
    })
    root.querySelector('.scrim').addEventListener('click', () => this.close(true))
    root.addEventListener('focusout', (e) => {
      if (this._open && e.relatedTarget && !root.contains(e.relatedTarget)) this.close(false)
    })
  }

  connectedCallback() {
    this._mark()
  }

  disconnectedCallback() {
    this.close(false)
  }

  attributeChangedCallback() {
    this._mark()
  }

  /** Marks the tile of the page this switcher sits on. */
  _mark() {
    const current = this.getAttribute('current')
    for (const tile of this._tiles) {
      if (tile.dataset.key === current) tile.setAttribute('aria-current', 'page')
      else tile.removeAttribute('aria-current')
    }
  }

  /** Opens the tiles and moves focus to the current page's tile, or to the tile at `index`. */
  open(index) {
    if (this._open) return
    this._open = true
    this._layer.setAttribute('data-open', '')
    if (this._topLayer) this._layer.showPopover()
    this._trigger.setAttribute('aria-expanded', 'true')
    this._position()
    document.addEventListener('pointerdown', this._onDocPointer, true)
    document.addEventListener('keydown', this._onDocKey, true)
    window.addEventListener('resize', this._place)
    window.addEventListener('scroll', this._place, { capture: true, passive: true })
    const at = index ?? Math.max(0, this._tiles.findIndex((t) => t.getAttribute('aria-current') === 'page'))
    this._tiles[at].focus({ preventScroll: true })
  }

  /** Closes the tiles. `returnFocus` puts focus back on the button. */
  close(returnFocus) {
    if (!this._open) return
    this._open = false
    document.removeEventListener('pointerdown', this._onDocPointer, true)
    document.removeEventListener('keydown', this._onDocKey, true)
    window.removeEventListener('resize', this._place)
    window.removeEventListener('scroll', this._place, { capture: true })
    if (this._topLayer && this._layer.matches(':popover-open')) this._layer.hidePopover()
    this._layer.removeAttribute('data-open')
    this._trigger.setAttribute('aria-expanded', 'false')
    if (returnFocus) this._trigger.focus({ preventScroll: true })
  }

  /** Under the button and flush with its right edge, flipped above when there is no room below. A sheet places itself. */
  _position() {
    const style = this._layer.style
    if (this._sheet.matches) {
      style.removeProperty('top')
      style.removeProperty('left')
      return
    }
    const button = this._trigger.getBoundingClientRect()
    const width = this._layer.offsetWidth
    const height = this._layer.offsetHeight
    const left = Math.min(Math.max(EDGE, button.right - width), window.innerWidth - width - EDGE)
    const below = button.bottom + EDGE
    const top = below + height > window.innerHeight - EDGE && button.top - EDGE - height >= EDGE ? button.top - EDGE - height : below
    style.setProperty('left', `${Math.round(left)}px`)
    style.setProperty('top', `${Math.round(top)}px`)
  }

  _onPanelKey(e) {
    const at = this._tiles.indexOf(this.shadowRoot.activeElement)
    if (at < 0) return
    const last = this._tiles.length - 1
    let to = at
    if (e.key === 'ArrowRight') to = at === last ? 0 : at + 1
    else if (e.key === 'ArrowLeft') to = at === 0 ? last : at - 1
    else if (e.key === 'ArrowDown') to = at + COLUMNS <= last ? at + COLUMNS : at
    else if (e.key === 'ArrowUp') to = at - COLUMNS >= 0 ? at - COLUMNS : at
    else if (e.key === 'Home') to = 0
    else if (e.key === 'End') to = last
    else if (e.key === 'Enter') {
      // The link's own activation follows; only the host page's shortcuts are kept out.
      e.stopPropagation()
      return
    } else if (e.key === ' ') {
      e.preventDefault()
      e.stopPropagation()
      if (!e.repeat) this._tiles[at].click()
      return
    } else return
    e.preventDefault()
    e.stopPropagation()
    this._tiles[to].focus({ preventScroll: true })
  }
}

if (!customElements.get('omniflow-switch')) customElements.define('omniflow-switch', OmniflowSwitch)

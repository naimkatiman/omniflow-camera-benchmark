// Small DOM helpers. The deck is plain TypeScript: no framework, no virtual DOM.

export type Child = Node | string | number | null | undefined | false | Child[]

export interface Attrs {
  class?: string
  text?: string
  html?: never
  style?: Partial<Record<string, string>>
  data?: Record<string, string | number | boolean | undefined>
  aria?: Record<string, string | number | boolean | undefined>
  [key: string]: unknown
}

function append(parent: Node, child: Child): void {
  if (child === null || child === undefined || child === false) return
  if (Array.isArray(child)) {
    for (const c of child) append(parent, c)
    return
  }
  parent.appendChild(typeof child === 'string' || typeof child === 'number' ? document.createTextNode(String(child)) : child)
}

/** Create an HTML element. Text always goes in as text nodes, never as markup. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag)
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null || value === false) continue
    if (key === 'class') el.className = String(value)
    else if (key === 'text') el.textContent = String(value)
    else if (key === 'style') {
      for (const [prop, v] of Object.entries(value as Record<string, string>)) el.style.setProperty(prop, v)
    } else if (key === 'data') {
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) if (v !== undefined) el.dataset[k] = String(v)
    } else if (key === 'aria') {
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) if (v !== undefined) el.setAttribute(`aria-${k}`, String(v))
    } else if (value === true) el.setAttribute(key, '')
    else el.setAttribute(key, String(value))
  }
  append(el, children)
  return el
}

const SVG_NS = 'http://www.w3.org/2000/svg'

/** Create an SVG element. */
export function s<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number | undefined> = {}, ...children: Child[]): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag)
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined) continue
    el.setAttribute(key, String(value))
  }
  append(el, children)
  return el
}

/** Parse a trusted, hand-written SVG string (the built-in fallback glyphs) into an element. */
export function svgFromString(markup: string): SVGSVGElement | null {
  const doc = new DOMParser().parseFromString(markup, 'image/svg+xml')
  const root = doc.documentElement
  if (!root || root.nodeName.toLowerCase() !== 'svg' || doc.querySelector('parsererror')) return null
  return document.importNode(root, true) as unknown as SVGSVGElement
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

/** Toggle a data flag in a way CSS can read: present as "true", absent otherwise. */
export function flag(el: Element, name: string, on: boolean): void {
  if (on) el.setAttribute(`data-${name}`, 'true')
  else el.removeAttribute(`data-${name}`)
}

/** The deck's design unit in CSS pixels for one slide box: 1 at 1920 x 1080, scaled with the box. */
export function unitOf(slideBox: Element): number {
  const width = slideBox.getBoundingClientRect().width
  return width > 0 ? width / 1920 : 1
}

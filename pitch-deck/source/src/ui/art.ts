// Icons and the brand mark: the VectorCraft file from public/art when it is there, the built-in glyph until then.

import type { DeckEnv } from '../deck/env'
import { loadSvg } from '../deck/assets'
import { h } from './dom'
import { builtinIcon, markSvg } from './glyphs'

/** An icon box. Starts with the built-in glyph and swaps to art/<name>.svg once that loads. */
export function icon(env: DeckEnv, name: string, className = ''): HTMLSpanElement {
  const box = h('span', { class: `icon ${className}`.trim(), data: { icon: name } })
  const builtin = builtinIcon(name)
  if (builtin) box.appendChild(builtin)
  void loadSvg(env, `art/${name}.svg`).then((svg) => {
    if (!svg) return
    box.replaceChildren(svg)
    box.dataset.art = 'file'
  })
  return box
}

/** The brand mark. */
export function brandMark(env: DeckEnv, className = ''): HTMLSpanElement {
  const box = h('span', { class: `mark ${className}`.trim() })
  const builtin = markSvg()
  if (builtin) box.appendChild(builtin)
  void loadSvg(env, 'art/mark.svg').then((svg) => {
    if (svg) box.replaceChildren(svg)
  })
  return box
}

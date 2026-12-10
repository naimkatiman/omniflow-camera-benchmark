// Entry point: styles, the font, the deck (or the print handout), input, presenter chrome and the test hooks.

import './styles/tokens.css'
import './styles/base.css'
import './styles/layout.css'
import './styles/gauges.css'
import './styles/panels.css'
import './styles/slides.css'
import './styles/chrome.css'

import { SLIDES } from './content/slides'
import { readEnv, assetUrl, type DeckEnv } from './deck/env'
import { Deck, parseHash } from './deck/deck'
import { bindInput } from './deck/input'
import { buildChrome } from './deck/chrome'
import { buildPrint } from './deck/print'
import { whenSettled, isSettled } from './deck/settle'

interface DeckHooks {
  ready: Promise<void>
  settled(): boolean
  goto(slide: number, step: number): Promise<void>
  state(): { slide: number; step: number; steps: number }
}

declare global {
  interface Window {
    __deck?: DeckHooks
  }
}

const FONT = 'Plus Jakarta Sans'

/** The variable face, 200 to 800. Still and print captures block on it so no fallback face is ever drawn. */
async function loadFont(env: DeckEnv): Promise<void> {
  if (typeof FontFace === 'undefined' || !document.fonts) return
  const face = new FontFace(FONT, `url(${assetUrl(env, 'fonts/plus-jakarta-sans-latin-wght-normal.woff2')}) format('woff2')`, {
    weight: '200 800',
    style: 'normal',
    display: env.still || env.print ? 'block' : 'swap',
  })
  document.fonts.add(face)
  const timeout = new Promise<void>((resolve) => window.setTimeout(resolve, env.still || env.print ? 8000 : 2500))
  await Promise.race([
    face.load().then(() => Promise.all([document.fonts.load(`700 56px "${FONT}"`), document.fonts.load(`500 20px "${FONT}"`)])),
    timeout,
  ]).catch(() => undefined)
}

function start(): void {
  const env = readEnv()
  const root = document.getElementById('deck') as HTMLElement
  root.classList.toggle('is-still', env.still)
  root.classList.toggle('is-calm', env.calm)
  document.documentElement.classList.toggle('is-calm', env.calm)
  const font = loadFont(env)

  if (env.print) {
    root.removeAttribute('data-booting')
    const ready = font.then(() => {
      buildPrint(root, env)
      return whenSettled(20000)
    })
    window.__deck = {
      ready,
      settled: () => isSettled(),
      goto: () => Promise.resolve(),
      state: () => ({ slide: 10, step: SLIDES[9]!.steps.length - 1, steps: SLIDES[9]!.steps.length }),
    }
    return
  }

  const deck = new Deck(root, env)
  const hooks = buildChrome(deck, root)
  bindInput(deck, hooks)

  const first = parseHash(window.location.hash) ?? { slide: 1, step: 0 }
  const ready = (async () => {
    await font
    await deck.goto(first.slide, first.step, { immediate: true })
    root.removeAttribute('data-booting')
    await deck.stage.settledStart
  })()

  window.__deck = {
    ready,
    settled: () => deck.settled(),
    goto: (slide, step) => deck.goto(slide, step),
    state: () => deck.state(),
  }
}

start()

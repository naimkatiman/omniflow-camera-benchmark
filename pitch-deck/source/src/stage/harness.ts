// The stage builder's harness (stage.html): steps through every cue in slides.ts on the real stage, without the deck.
//
//   stage.html?slide=6&step=2&still=1     one step, captured deterministically
//   &guides=1                              the regions the deck's overlays take, the loop ring, and every anchor
//   &clean=1                               no label, no guides (for the fallback stills)
//   &pose=browse                           a bare pose with no cue
// Keys: Right and Left step through the deck's steps.
import type { AnchorName, StageCue } from '../contracts'
import { SLIDES } from '../content/slides'
import { createStage, type StageDebug } from './index'

const q = new URLSearchParams(location.search)
const still = q.get('still') === '1'

// &model=blender/work/out/ : load store.glb and choreo.json from another folder of the project (a model the Blender
// builder has not installed yet), so the stage can be checked against it. Harness only; the stage itself always
// reads public/models/.
const modelDir = q.get('model')
if (modelDir && /^[\w./-]+\/$/.test(modelDir) && !modelDir.includes('..')) {
  const original = window.fetch.bind(window)
  window.fetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const m = /models\/(store\.glb|choreo\.json)$/.exec(url)
    return original(m ? `${import.meta.env.BASE_URL}${modelDir}${m[1]}` : input, init)
  }
}
const guides = q.get('guides') === '1'
if (q.get('clean') === '1') document.body.classList.add('clean')

const canvas = document.getElementById('stage') as HTMLCanvasElement
const overlay = document.getElementById('overlay') as HTMLDivElement
const tag = document.getElementById('tag') as HTMLDivElement

const stage = createStage({ canvas, assetBase: import.meta.env.BASE_URL, still, reducedMotion: false }) as ReturnType<typeof createStage> & { debug: () => StageDebug }

const steps: { slide: number; step: number; label: string; cue: StageCue }[] = SLIDES.flatMap((s) =>
  s.steps.map((st, i) => ({ slide: s.n, step: i, label: st.label, cue: st.stage })),
)
let index = Math.max(0, steps.findIndex((s) => s.slide === Number(q.get('slide') ?? 1) && s.step === Number(q.get('step') ?? 0)))

const ANCHOR_NAMES: AnchorName[] = [
  'zoneA', 'zoneB', 'zoneC', 'zoneD', 'entrance', 'exit', 'walkway', 'saleSign', 'fittingDisplay', 'counter3',
  'stationEnter', 'stationBrowse', 'stationTryOn', 'stationPay', 'stationOperate',
]
const dots = new Map<AnchorName, HTMLDivElement>()

function drawGuides(): void {
  overlay.querySelectorAll('.guide, .ring').forEach((n) => n.remove())
  if (!guides) return
  const k = window.innerHeight / 1080
  const add = (cls: string, l: number, t: number, w: number, h: number): void => {
    const d = document.createElement('div')
    d.className = cls
    Object.assign(d.style, { left: `${l * k}px`, top: `${t * k}px`, width: `${w * k}px`, height: `${h * k}px` })
    overlay.append(d)
  }
  const cur = steps[index]
  const layout = SLIDES.find((s) => s.n === cur?.slide)?.layout
  // Headline block: top left, 60 percent wide, 260 px high.
  add('guide', 0, 0, 1152, 260)
  if (layout === 'stage') add('guide', 1920 - 24 - 576, 0, 576 + 24, 1080)
  if (layout === 'journey') add('guide', 0, 780, 1920, 300)
  if (layout === 'loop') add('ring', 960 - 360, 540 - 360, 720, 720)
}

function placeDots(): void {
  if (!guides) return
  for (const name of ANCHOR_NAMES) {
    let d = dots.get(name)
    if (!d) {
      d = document.createElement('div')
      d.className = 'anchor'
      d.innerHTML = `<span>${name}</span>`
      overlay.append(d)
      dots.set(name, d)
    }
    const p = stage.project(name)
    d.style.display = p.visible ? 'block' : 'none'
    d.style.transform = `translate(${p.x}px, ${p.y}px)`
  }
}

function label(): void {
  const cur = steps[index]
  const pose = q.get('pose')
  tag.textContent = pose ? `pose ${pose}` : cur ? `${cur.slide}/${cur.step}  ${cur.cue.pose}  ${cur.label}` : ''
}

function settle(): Promise<void> {
  return new Promise((resolve) => {
    const check = (): void => {
      if (stage.isSettled()) resolve()
      else requestAnimationFrame(check)
    }
    requestAnimationFrame(check)
  })
}

async function goto(slide: number, step: number, immediate = still): Promise<void> {
  const i = steps.findIndex((s) => s.slide === slide && s.step === step)
  if (i < 0) throw new Error(`no step ${slide}/${step}`)
  index = i
  stage.apply(steps[i]!.cue, { immediate })
  label()
  drawGuides()
  await settle()
}

async function pose(name: string, immediate = true): Promise<void> {
  stage.apply({ pose: name as StageCue['pose'] }, { immediate })
  tag.textContent = `pose ${name}`
  await settle()
}

const ready = stage.ready.then(async () => {
  const p = q.get('pose')
  if (p) await pose(p)
  else await goto(steps[index]!.slide, steps[index]!.step, true)
  placeDots()
})
ready.catch((e: unknown) => {
  tag.textContent = `stage failed: ${String(e)}`
})

stage.onFrame(placeDots)
addEventListener('resize', () => {
  stage.resize()
  drawGuides()
})
addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight' && index < steps.length - 1) void goto(steps[index + 1]!.slide, steps[index + 1]!.step)
  if (e.key === 'ArrowLeft' && index > 0) void goto(steps[index - 1]!.slide, steps[index - 1]!.step)
})

/** Counts animation frames for ms milliseconds. */
function fps(ms: number): Promise<number> {
  return new Promise((resolve) => {
    let frames = 0
    const start = performance.now()
    const tick = (now: number): void => {
      frames++
      if (now - start >= ms) resolve((frames * 1000) / (now - start))
      else requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
}

Object.assign(window, {
  __stage: {
    ready,
    settled: () => stage.isSettled(),
    goto,
    pose,
    fps,
    debug: () => stage.debug(),
    project: (name: AnchorName) => stage.project(name),
    steps: () => steps.map(({ slide, step, label: l, cue }) => ({ slide, step, label: l, pose: cue.pose })),
  },
})

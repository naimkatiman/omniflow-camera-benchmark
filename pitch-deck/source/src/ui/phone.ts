// Slide 7 panel: a mock of the staff phone task. Four constraint checks tick first, then the task arrives
// and steps through Sent, Accepted, Ready. Frame from art/phone.svg (its "screen" part) or drawn in CSS.

import type { Caveat } from '../contracts'
import type { PhonePanel } from '../slides/panels'
import type { SlideContext } from '../slides/types'
import { loadSvg } from '../deck/assets'
import { track } from '../deck/settle'
import { h } from './dom'
import { brandMark, icon } from './art'
import { builtinIcon } from './glyphs'
import { panelCaption, reveal, type PanelView } from './panel'

const wait = (ms: number): Promise<void> => new Promise((r) => window.setTimeout(r, ms))

export function phonePanel(ctx: SlideContext, p: PhonePanel, pills: Caveat[]): PanelView {
  const checks = p.checks.map((text) => h('li', { class: 'check' }, h('span', { class: 'check__box' }, builtinIcon('tick')), h('span', {}, text)))
  const checkList = h('ul', { class: 'checks rv' }, checks)

  const dots = p.states.map((state) => h('li', { class: 'tracker__step' }, h('span', { class: 'tracker__dot' }), h('span', { class: 'tracker__word' }, state)))
  const tracker = h('ol', { class: 'tracker' }, dots)
  // The m07-task-steps Lottie is 600 px wide; inside a phone screen about 240 px wide its words would draw near
  // 10 px, under the deck's 18 px floor. The tracker is drawn in DOM at readable size instead.
  const trackerBox = h('div', { class: 'tracker-box' }, tracker)
  const task = h(
    'div',
    { class: 'task rv' },
    h('div', { class: 'task__head' }, h('span', { class: 'task__well' }, icon(ctx.env, 'icon-pay', 'task__icon')), h('p', { class: 'task__title' }, p.task)),
    h('p', { class: 'task__rule' }, p.rule),
    h('p', { class: 'task__flow' }, p.flow),
    trackerBox,
  )
  // Before the task is sent the phone shows the app at rest: the mark alone, no words.
  const idle = h('div', { class: 'phone__idle', 'aria-hidden': 'true' }, brandMark(ctx.env, 'phone__idle-mark'))
  const screen = h('div', { class: 'phone__screen' }, h('span', { class: 'phone__notch', 'aria-hidden': 'true' }), idle, task)
  const phone = h('div', { class: 'phone' }, h('div', { class: 'phone__frame', 'aria-hidden': 'true' }), screen)
  // The constraint checks run on the system before any phone is buzzed, so they sit beside the phone.
  const el = h('div', { class: 'panel-wrap phone-wrap' }, panelCaption(p.label, pills), h('div', { class: 'phone-row' }, checkList, phone))

  // The VectorCraft frame, with the screen placed over its "screen" part.
  void loadSvg(ctx.env, p.frame).then(async (svg) => {
    if (!svg) return
    const part = svg.querySelector('[data-name="screen"]') as SVGGraphicsElement | null
    if (!part) return
    const frameBox = phone.querySelector('.phone__frame') as HTMLElement
    frameBox.replaceChildren(svg)
    phone.classList.add('has-art')
    await track(new Promise((r) => requestAnimationFrame(() => r(undefined))))
    try {
      const vb = svg.viewBox.baseVal
      const b = part.getBBox()
      if (!vb || vb.width <= 0 || b.width <= 0) throw new Error('no box')
      phone.style.aspectRatio = `${vb.width} / ${vb.height}`
      Object.assign(screen.style, {
        left: `${((b.x - vb.x) / vb.width) * 100}%`,
        top: `${((b.y - vb.y) / vb.height) * 100}%`,
        width: `${(b.width / vb.width) * 100}%`,
        height: `${(b.height / vb.height) * 100}%`,
      })
    } catch {
      frameBox.replaceChildren()
      phone.classList.remove('has-art')
    }
  })

  let run = 0
  const setState = (i: number): void => {
    dots.forEach((d, k) => {
      d.classList.toggle('is-done', k < i)
      d.classList.toggle('is-now', k === i)
    })
  }

  let checksOn = false
  let taskOn = false
  return {
    el,
    setStep(step, immediate) {
      const calm = immediate || ctx.calm
      el.classList.toggle('no-anim', calm)
      const nextChecks = step >= p.checksFromStep
      reveal(checkList, nextChecks)
      if (nextChecks && !checksOn && !calm) {
        checks.forEach((c, i) => {
          c.style.setProperty('--d', `${120 + i * 160}ms`)
        })
        checkList.classList.add('is-ticking')
      } else if (calm) checkList.classList.remove('is-ticking')
      checksOn = nextChecks

      const nextTask = step >= p.taskFromStep
      reveal(task, nextTask)
      idle.classList.toggle('is-off', nextTask)
      const last = p.states.length - 1
      if (!nextTask) {
        run++
        setState(-1)
      } else if (!taskOn && !calm) {
        // Sent, then Accepted, then Ready, in real time.
        const mine = ++run
        void track(
          (async () => {
            for (let i = 0; i <= last; i++) {
              if (mine !== run) return
              setState(i)
              if (i < last) await wait(900)
            }
          })(),
        )
      } else if (!taskOn || calm) {
        run++
        setState(last)
      }
      taskOn = nextTask
    },
    dispose() {
      run++
    },
  }
}

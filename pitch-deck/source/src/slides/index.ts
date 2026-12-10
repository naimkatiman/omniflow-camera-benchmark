// One renderer per layout.

import type { SlideContent } from '../contracts'
import { titleSlide } from './title'
import { journeySlide } from './journey'
import { stageSlide } from './stage'
import { loopSlide } from './loop'
import { valueSlide } from './value'
import { evidenceSlide } from './evidence'
import type { SlideContext, SlideView } from './types'

export function renderSlide(slide: SlideContent, ctx: SlideContext): SlideView {
  switch (slide.layout) {
    case 'title':
      return titleSlide(slide, ctx)
    case 'journey':
      return journeySlide(slide, ctx)
    case 'stage':
      return stageSlide(slide, ctx)
    case 'loop':
      return loopSlide(slide, ctx)
    case 'value':
      return valueSlide(slide, ctx)
    case 'evidence':
      return evidenceSlide(slide, ctx)
  }
}

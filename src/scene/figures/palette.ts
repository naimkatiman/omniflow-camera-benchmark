/**
 * What the figures wear. Figures are model material, not portraits: every
 * tone sits between ink and stone, the range the garments on the racks use,
 * so a shopper can never be mistaken for a crowd-state colour. The head is a
 * pale putty tone rather than a skin colour: faintly warm, a step darker than
 * the floor, so it reads as a head from the overview and as a face in a scarf.
 * Staff are the one exception: they belong to the system, so they wear
 * system blue with white marks.
 *
 * The shader receives the tones as one uniform array and each instance picks
 * from it by index, so an outfit costs four small numbers per figure.
 */
import type { Color } from 'three'
import { color } from '../../theme/tokens'
import { blend, paint } from '../lighting'

/** Index of each tone in FIGURE_TONES. */
export const TONE = {
  ink: 0,
  inkMid: 1,
  inkSoft: 2,
  slate: 3,
  stone: 4,
  stoneLight: 5,
  /** The two festive accents, knocked back towards ink further than on the racks: a whole coat is more cloth than a hanger. */
  maroon: 6,
  gold: 7,
  /** Head, neck, hands. */
  skin: 8,
  hairDark: 9,
  hairSoft: 10,
  shoes: 11,
  bag: 12,
  /** Staff marks: lanyard, badge, apron. */
  accent: 13,
  system: 14,
  systemDeep: 15,
  /** A figure the store remembers but cannot see right now. */
  ghost: 16,
} as const

export const TONE_COUNT = 17

export const FIGURE_TONES: readonly Color[] = [
  paint(blend(color.ink, color.inkSoft, 0.1)),
  paint(blend(color.ink, color.inkSoft, 0.5)),
  paint(color.inkSoft),
  paint(blend(color.inkSoft, color.garmentStone, 0.4)),
  paint(blend(color.garmentStone, color.inkSoft, 0.26)),
  paint(blend(color.garmentStone, color.inkSoft, 0.12)),
  paint(blend(blend(color.maroon, color.ink, 0.4), color.inkSoft, 0.3)),
  paint(blend(blend(color.gold, color.ink, 0.42), color.inkSoft, 0.34)),
  // A trace of warmth and a step darker than the palest cloth: enough for a face to show inside a pale scarf.
  paint(blend(blend(color.garmentStone, color.gold, 0.22), color.inkSoft, 0.12)),
  paint(blend(color.ink, color.inkSoft, 0.05)),
  paint(blend(color.ink, color.inkSoft, 0.42)),
  paint(blend(color.ink, color.inkSoft, 0.06)),
  // Pale paper, a step below the floor: a white bag on the white floor disappears.
  paint(blend(blend(color.garmentStone, color.gold, 0.18), color.model, 0.2)),
  paint(color.model),
  paint(color.system),
  paint(blend(color.system, color.ink, 0.55)),
  paint(blend(color.uncertain, color.model, 0.3)),
]

/**
 * Where a figure standing in the walkway is pushed: its clothes shift towards
 * a deep version of the blocked colour. A tone shift only, no outline and no
 * glow, so it reads as part of the model.
 */
export const EMPHASIS_TONE: Color = paint(blend(color.blocked, color.ink, 0.38))
/** How far full emphasis moves cloth towards EMPHASIS_TONE. */
export const EMPHASIS_STRENGTH = 0.44
/** Hair, headwear and shoes take this share of it, skin and the bag none: a red head stops reading as a person. */
export const EMPHASIS_TRIM_SHARE = 0.15

export interface Outfit {
  top: number
  bottom: number
  hair: number
}

/**
 * Two-tone outfits, always a lighter and a darker half so the break at the
 * waist shows from the overview. Twelve outfits, of which one is maroon and
 * one gold: the accents stay rare.
 */
export const SHOPPER_OUTFITS: readonly Outfit[] = [
  { top: TONE.stone, bottom: TONE.ink, hair: TONE.hairDark },
  { top: TONE.ink, bottom: TONE.inkSoft, hair: TONE.hairSoft },
  { top: TONE.slate, bottom: TONE.ink, hair: TONE.hairDark },
  { top: TONE.stoneLight, bottom: TONE.inkMid, hair: TONE.hairDark },
  { top: TONE.inkMid, bottom: TONE.slate, hair: TONE.hairDark },
  { top: TONE.maroon, bottom: TONE.ink, hair: TONE.hairDark },
  { top: TONE.inkSoft, bottom: TONE.ink, hair: TONE.hairSoft },
  { top: TONE.stone, bottom: TONE.inkSoft, hair: TONE.hairDark },
  { top: TONE.ink, bottom: TONE.stone, hair: TONE.hairDark },
  { top: TONE.slate, bottom: TONE.inkMid, hair: TONE.hairSoft },
  { top: TONE.gold, bottom: TONE.ink, hair: TONE.hairDark },
  { top: TONE.stoneLight, bottom: TONE.ink, hair: TONE.hairSoft },
]

/** A headscarf is cloth, so it takes a garment tone instead of a hair tone. */
export const SCARF_TONES: readonly number[] = [TONE.inkSoft, TONE.stoneLight, TONE.inkMid, TONE.slate, TONE.maroon, TONE.ink]

/** How light each garment tone is, 0 the darkest. */
const LIGHTNESS: Readonly<Record<number, number>> = {
  [TONE.ink]: 0,
  [TONE.inkMid]: 1,
  [TONE.inkSoft]: 2,
  [TONE.maroon]: 2,
  [TONE.gold]: 3,
  [TONE.slate]: 3,
  [TONE.stone]: 4,
  [TONE.stoneLight]: 5,
}

/** The scarf for a person: the first scarf tone from their pick on that is clearly lighter or darker than the top it lies on. */
export function scarfTone(pick: number, top: number): number {
  for (let k = 0; k < SCARF_TONES.length; k++) {
    const tone = SCARF_TONES[(pick + k) % SCARF_TONES.length]
    if (Math.abs(LIGHTNESS[tone] - LIGHTNESS[top]) >= 2) return tone
  }
  return SCARF_TONES[pick % SCARF_TONES.length]
}

export const STAFF_OUTFIT: Outfit = { top: TONE.system, bottom: TONE.systemDeep, hair: TONE.hairDark }

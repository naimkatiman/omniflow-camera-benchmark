/**
 * What the figures wear. Figures are model material, not portraits: every
 * tone sits between ink and stone, the range the garments on the racks use,
 * with two warm tones mixed from the same tokens, so a shopper can never be
 * mistaken for a crowd-state colour. The palest cloth is a clear step darker
 * than the floor: at the floor's own value a body reads as see-through. Skin
 * is the one natural colour: five quiet tones from light to deep brown, low
 * enough in saturation that a face never reads as the amber or orange of a
 * crowd state, and each person keeps theirs. Staff belong to the system, so
 * they wear system blue with white marks.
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
  /** The first skin tone as it was before there were five; kept so older indices stay valid. Use skinTone(). */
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
  /** Head, neck, hands: SKIN_TONE_COUNT tones from here on, light to deep. */
  skinFirst: 17,
  /** Warm cloth, pale and mid: mixed from stone, gold and maroon. */
  cream: 22,
  taupe: 23,
  hairBrown: 24,
  hairGrey: 25,
} as const

export const SKIN_TONE_COUNT = 5
export const TONE_COUNT = 26

/** Skin, light to deep. Display colours; the model's light adds its own warmth. */
const SKIN_HEX: readonly string[] = ['#EBCDB4', '#DDB796', '#C99C78', '#AC7C59', '#845A40']
/** How common each is in the crowd, out of 16. */
const SKIN_SHARE: readonly number[] = [3, 5, 4, 3, 1]

export const FIGURE_TONES: readonly Color[] = [
  paint(blend(color.ink, color.inkSoft, 0.1)),
  paint(blend(color.ink, color.inkSoft, 0.5)),
  paint(color.inkSoft),
  paint(blend(color.inkSoft, color.garmentStone, 0.3)),
  paint(blend(color.garmentStone, color.inkSoft, 0.38)),
  paint(blend(color.garmentStone, color.inkSoft, 0.22)),
  paint(blend(blend(color.maroon, color.ink, 0.4), color.inkSoft, 0.3)),
  paint(blend(blend(color.gold, color.ink, 0.42), color.inkSoft, 0.34)),
  paint(SKIN_HEX[1]),
  paint(blend(color.ink, color.inkSoft, 0.05)),
  paint(blend(color.ink, color.inkSoft, 0.42)),
  paint(blend(color.ink, color.inkSoft, 0.06)),
  // Pale paper, a step below the floor: a white bag on the white floor disappears.
  paint(blend(blend(color.garmentStone, color.gold, 0.18), color.model, 0.2)),
  paint(color.model),
  paint(color.system),
  paint(blend(color.system, color.ink, 0.55)),
  // A person held at their last known place: the uncertain grey itself, solid enough to count heads by.
  paint(blend(color.uncertain, color.inkSoft, 0.3)),
  ...SKIN_HEX.map((hex) => paint(hex)),
  paint(blend(blend(color.garmentStone, color.gold, 0.3), color.inkSoft, 0.2)),
  paint(blend(blend(color.gold, color.maroon, 0.4), color.inkSoft, 0.5)),
  paint(blend(blend(color.gold, color.maroon, 0.55), color.ink, 0.74)),
  paint(blend(color.inkSoft, color.garmentStone, 0.5)),
]

/**
 * The ghost look takes the colour out of a figure and pulls the grey value of every part towards the ghost tone:
 * dark cloth this far, the palest cloth further, because a pale shirt left pale disappears into the pale floor of
 * an area that cannot be seen. Enough light and dark stays that thirty held people do not merge into one mass.
 */
export const GHOST_FLATTEN = 0.3
export const GHOST_FLATTEN_PALE = 0.62
/** How much paler the edge of a held figure is drawn, so it keeps its outline against the next one and against the racks. */
export const GHOST_RIM = 0.1

/** The skin tone for a person, from any stable number in [0, 1). */
export function skinTone(pick: number): number {
  let left = Math.min(0.9999, Math.max(0, pick)) * 16
  for (let i = 0; i < SKIN_TONE_COUNT; i++) {
    left -= SKIN_SHARE[i]
    if (left < 0) return TONE.skinFirst + i
  }
  return TONE.skinFirst
}

/**
 * Where a figure standing in the walkway is pushed: its clothes shift towards
 * a deep version of the blocked colour. A tone shift only, no outline and no
 * glow, so it reads as part of the model.
 */
export const EMPHASIS_TONE: Color = paint(blend(color.blocked, color.ink, 0.38))
/** How far full emphasis moves dark cloth towards EMPHASIS_TONE, and how far the palest cloth: it has further to go to stop at a red and not at pink. */
export const EMPHASIS_STRENGTH = 0.44
export const EMPHASIS_STRENGTH_PALE = 0.86
/** Hair, headwear and shoes take this share of it, skin and the bag none: a red head stops reading as a person. */
export const EMPHASIS_TRIM_SHARE = 0.15

export interface Outfit {
  top: number
  bottom: number
}

/**
 * Two-tone outfits, always a lighter and a darker half so the break at the
 * waist shows from the overview. Eighteen outfits, of which one is maroon and
 * one gold: the accents stay rare.
 */
export const SHOPPER_OUTFITS: readonly Outfit[] = [
  { top: TONE.stone, bottom: TONE.ink },
  { top: TONE.ink, bottom: TONE.inkSoft },
  { top: TONE.slate, bottom: TONE.ink },
  { top: TONE.stoneLight, bottom: TONE.inkMid },
  { top: TONE.inkMid, bottom: TONE.slate },
  { top: TONE.maroon, bottom: TONE.ink },
  { top: TONE.inkSoft, bottom: TONE.ink },
  { top: TONE.cream, bottom: TONE.inkMid },
  { top: TONE.ink, bottom: TONE.stone },
  { top: TONE.slate, bottom: TONE.inkMid },
  { top: TONE.gold, bottom: TONE.ink },
  { top: TONE.stoneLight, bottom: TONE.ink },
  { top: TONE.taupe, bottom: TONE.ink },
  { top: TONE.inkMid, bottom: TONE.cream },
  { top: TONE.cream, bottom: TONE.taupe },
  { top: TONE.stone, bottom: TONE.inkSoft },
  { top: TONE.taupe, bottom: TONE.stoneLight },
  { top: TONE.ink, bottom: TONE.taupe },
]

/** Hair, by how common each is in the crowd, out of 16: near black, dark brown, dark grey, grey. */
const HAIR_TONES: readonly number[] = [TONE.hairDark, TONE.hairBrown, TONE.hairSoft, TONE.hairGrey]
const HAIR_SHARE: readonly number[] = [8, 4, 3, 1]

/** The hair tone for a person, from any stable number in [0, 1). */
export function hairTone(pick: number): number {
  let left = Math.min(0.9999, Math.max(0, pick)) * 16
  for (let i = 0; i < HAIR_TONES.length; i++) {
    left -= HAIR_SHARE[i]
    if (left < 0) return HAIR_TONES[i]
  }
  return TONE.hairDark
}

/** A headscarf is cloth, so it takes a garment tone instead of a hair tone. */
export const SCARF_TONES: readonly number[] = [TONE.inkSoft, TONE.stoneLight, TONE.inkMid, TONE.cream, TONE.slate, TONE.maroon, TONE.ink]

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
  [TONE.taupe]: 2,
  [TONE.cream]: 5,
}

/** The scarf for a person: the first scarf tone from their pick on that is clearly lighter or darker than the top it lies on. */
export function scarfTone(pick: number, top: number): number {
  for (let k = 0; k < SCARF_TONES.length; k++) {
    const tone = SCARF_TONES[(pick + k) % SCARF_TONES.length]
    if (Math.abs(LIGHTNESS[tone] - LIGHTNESS[top]) >= 2) return tone
  }
  return SCARF_TONES[pick % SCARF_TONES.length]
}

export const STAFF_OUTFIT: Outfit = { top: TONE.system, bottom: TONE.systemDeep }

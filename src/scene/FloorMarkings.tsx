import type { ReactNode } from 'react'
import { Text } from '@react-three/drei'
import { COUNTERS, ENTRANCE, EXIT, STORE, ZONES, ZONE_ORDER } from '../sim/layout'
import type { ZoneId } from '../sim/types'
import { COUNTER, SLAB, WALL } from './dims'
import { useDetailSwap } from './detail'
import { FONT } from './font'
import { floorLetterPaint, printWhiteOnTop, slabWordPaint } from './materials'

const FLAT: [number, number, number] = [-Math.PI / 2, 0, 0]
/** Paint sits a hair above the floor; the material's polygon offset does the rest. */
const PAINT_Y = 0.003

/**
 * The door words are lettered on the lip of the base slab outside each door, like the labels on an architect's
 * model. Painted on the floor inside, they lay under the people counter, the queue and everyone walking through.
 */
const DOOR_WORD_Z = STORE.z1 + WALL.thickness + (SLAB.lip - 0.045) / 2
const DOOR_WORD_SIZE = 0.3
/** The door words are lettered while a metre covers this many pixels. Below that (overview, comparison) they are smudges. */
const DOOR_WORD_PIXELS_PER_METRE = 34

/** Bay-marking size per zone, fitted to the room each one has. */
const LETTER_SIZE: Record<ZoneId, number> = { A: 4.6, B: 3.7, C: 2.7, D: 4.0 }

/**
 * Words and letters on the model: the big zone letters painted on the floor, Entrance and Exit lettered on the
 * base outside the doors, and the counter numbers.
 */
export function FloorMarkings(): ReactNode {
  const { fine: doorWords } = useDetailSwap(DOOR_WORD_PIXELS_PER_METRE)
  return (
    <>
      {ZONE_ORDER.map((id) => (
        <Text
          key={id}
          font={FONT.bold}
          fontSize={LETTER_SIZE[id]}
          material={floorLetterPaint}
          position={[ZONES[id].anchor[0], PAINT_Y, ZONES[id].anchor[1]]}
          rotation={FLAT}
          anchorX="center"
          anchorY="middle"
          renderOrder={-20}
          receiveShadow
        >
          {id}
        </Text>
      ))}
      <group ref={doorWords} position={[0, SLAB.top + 0.002, DOOR_WORD_Z]}>
        {([['Entrance', ENTRANCE.centre[0]], ['Exit', EXIT.centre[0]]] as const).map(([word, x]) => (
          <Text
            key={word}
            font={FONT.semibold}
            fontSize={DOOR_WORD_SIZE}
            letterSpacing={0.06}
            material={slabWordPaint}
            position={[x, 0, 0]}
            rotation={FLAT}
            anchorX="center"
            anchorY="middle"
            renderOrder={-10}
          >
            {word}
          </Text>
        ))}
      </group>
      {COUNTERS.map((c) => (
        <Text
          key={c.id}
          font={FONT.bold}
          fontSize={0.4}
          material={printWhiteOnTop}
          position={[c.x + 0.36, COUNTER.topY + 0.002, c.z + 0.52]}
          rotation={FLAT}
          anchorX="center"
          anchorY="middle"
          renderOrder={-10}
        >
          {String(c.id)}
        </Text>
      ))}
    </>
  )
}

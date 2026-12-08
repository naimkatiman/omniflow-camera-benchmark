import type { ReactNode } from 'react'
import { Text } from '@react-three/drei'
import { COUNTERS, ENTRANCE, EXIT, STORE } from '../sim/layout'
import { COUNTER, SLAB, WALL } from './dims'
import { useDetailSwap } from './detail'
import { FONT } from './font'
import { printWhiteOnTop, slabWordPaint } from './materials'

const FLAT: [number, number, number] = [-Math.PI / 2, 0, 0]

/**
 * The door words are lettered on the lip of the base slab outside each door, like the labels on an architect's
 * model. Painted on the floor inside, they lay under the people counter, the queue and everyone walking through.
 */
const DOOR_WORD_Z = STORE.z1 + WALL.thickness + (SLAB.lip - 0.045) / 2
const DOOR_WORD_SIZE = 0.3
/** The door words are lettered while a metre covers this many pixels. Below that (overview, comparison) they are smudges. */
const DOOR_WORD_PIXELS_PER_METRE = 34

/**
 * Words on the model: Entrance and Exit lettered on the base outside the doors, and the counter numbers. The zones
 * carry no painted letter: the interface names two of them by icon (fitting, checkout), so C and D on the floor were
 * a second set of names, and under racks and people every letter showed only in pieces that read as stains.
 */
export function FloorMarkings(): ReactNode {
  const { fine: doorWords } = useDetailSwap(DOOR_WORD_PIXELS_PER_METRE)
  return (
    <>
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

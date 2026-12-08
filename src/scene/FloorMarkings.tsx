import type { ReactNode } from 'react'
import { Text } from '@react-three/drei'
import { COUNTERS, ENTRANCE, EXIT, ZONES, ZONE_ORDER } from '../sim/layout'
import type { ZoneId } from '../sim/types'
import { COUNTER } from './dims'
import { FONT } from './font'
import { floorLetterPaint, floorWordPaint, printWhiteOnTop } from './materials'

const FLAT: [number, number, number] = [-Math.PI / 2, 0, 0]
/** Paint sits a hair above the floor; the material's polygon offset does the rest. */
const PAINT_Y = 0.003

/** East half of the exit door: the checkout line forms along x = 10.4 and would stand on a centred word. */
const EXIT_WORD_X = EXIT.x1 - 0.95

/** Bay-marking size per zone, fitted to the room each one has. */
const LETTER_SIZE: Record<ZoneId, number> = { A: 4.6, B: 3.7, C: 2.7, D: 4.0 }

/**
 * Words and letters painted on the model: the big zone letters, Entrance and
 * Exit at the doors, and the counter numbers. They are lit and shadowed like
 * the floor they are painted on.
 */
export function FloorMarkings(): ReactNode {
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
      <Text font={FONT.semibold} fontSize={0.5} letterSpacing={0.02} material={floorWordPaint} position={[ENTRANCE.centre[0], PAINT_Y, 9.28]} rotation={FLAT} anchorX="center" anchorY="middle" renderOrder={-20} receiveShadow>
        Entrance
      </Text>
      <Text font={FONT.semibold} fontSize={0.5} letterSpacing={0.02} material={floorWordPaint} position={[EXIT_WORD_X, PAINT_Y, 9.28]} rotation={FLAT} anchorX="center" anchorY="middle" renderOrder={-20} receiveShadow>
        Exit
      </Text>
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

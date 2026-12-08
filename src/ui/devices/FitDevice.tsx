import type { ReactNode } from 'react'
import { UserRoundCheck, UserRoundX } from 'lucide-react'
import type { RoomState } from '../../sim/types'
import { color } from '../../theme/tokens'
import { stageLook } from '../lib/derive'
import { useSnap } from '../lib/hooks'
import { mmss } from '../lib/format'
import { Ico } from '../widgets/glyphs'
import { Num } from '../widgets/Num'
import { DeviceShell } from './DeviceShell'

const ROOM_TIP: Record<RoomState, string> = { free: 'Free', occupied: 'Occupied', reset: 'Vacated, not yet checked' }

/** The door states, named under the row. Only the states on the row are named. */
const KEY: readonly { state: RoomState; word: string }[] = [
  { state: 'free', word: 'Free' },
  { state: 'occupied', word: 'Busy' },
  { state: 'reset', word: 'Reset' },
]

interface RoomDotProps { state: RoomState; size?: number }

/** One room: an open ring when free, a quiet dot when occupied, an amber diamond when it needs a reset. */
function RoomDot({ state, size = 16 }: RoomDotProps): ReactNode {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden focusable={false}>
      {state === 'free' && <circle cx="12" cy="12" r="8.5" fill="none" stroke={color.clear} strokeWidth="4" />}
      {state === 'occupied' && <circle cx="12" cy="12" r="7" fill={color.inkFaint} />}
      {state === 'reset' && <path d="M12 2.5L21.5 12 12 21.5 2.5 12z" fill={color.building} stroke={color.building} strokeWidth="1.5" strokeLinejoin="round" />}
    </svg>
  )
}

/** The fitting room display. Rooms are known only by their door state; there is no camera in this zone. */
export function FitDevice(): ReactNode {
  const snap = useSnap()
  const f = snap.fitting
  const present = KEY.filter((k) => f.rooms.some((r) => r.state === k.state))
  return (
    <DeviceShell stage="fit" name="Fitting" look={stageLook(snap, 'fit')}>
      <div className="of-fit__top">
        <div className="of-fit__free">
          <Num className="of-num of-fit__count" value={f.free} />
          <span className="of-fit__of"><span className="of-label">/ {f.rooms.length}</span><span className="of-body of-strong">free</span></span>
        </div>
        {/* A reading, not a control: a labelled chip, so it cannot be taken for a button. */}
        <span
          className={`of-pill ${f.attendant ? 'of-pill--system' : 'of-pill--line'} of-fit__attendant`}
          data-tip={f.attendant ? 'An attendant is on post at the fitting rooms' : 'Nobody is on post at the fitting rooms'} data-tip-pos="left"
        >
          <Ico icon={f.attendant ? UserRoundCheck : UserRoundX} size={16} />
          {f.attendant ? 'Attendant' : 'No attendant'}
        </span>
      </div>
      <div className="of-fit__doors">
        <ol className="of-fit__rooms" aria-label="Rooms">
          {f.rooms.map((r) => (
            <li key={r.id} data-tip={`Room ${r.id + 1}: ${ROOM_TIP[r.state]}`} data-tip-pos="above" aria-label={`Room ${r.id + 1}: ${ROOM_TIP[r.state]}`}>
              <RoomDot state={r.state} />
            </li>
          ))}
        </ol>
        <ul className="of-fit__key of-label" aria-hidden>
          {present.map((k) => <li key={k.state}><RoomDot state={k.state} size={12} />{k.word}</li>)}
        </ul>
      </div>
      <div className="of-stats">
        <span className="of-stat of-stat--named" data-tip="People waiting for a room" data-tip-pos="above">
          <span className="of-label">Queue</span>
          <span className="of-stat__row"><Num className="of-num" value={f.queue} /></span>
        </span>
        <span className="of-stat of-stat--named" data-tip="Average wait for a room, min:sec" data-tip-pos="above">
          <span className="of-label">Wait</span>
          <span className="of-stat__row"><Num className="of-num" value={f.waitAvgS} format={mmss} /><span className="of-label">min</span></span>
        </span>
      </div>
    </DeviceShell>
  )
}

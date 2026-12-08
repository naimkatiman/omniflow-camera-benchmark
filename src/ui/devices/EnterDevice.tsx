import type { ReactNode } from 'react'
import { LogIn, LogOut } from 'lucide-react'
import type { Snapshot } from '../../sim/types'
import { stageLook } from '../lib/derive'
import { useSnap } from '../lib/hooks'
import { DASH } from '../lib/format'
import { CountRing } from '../widgets/CountRing'
import { Ico } from '../widgets/glyphs'
import { Num } from '../widgets/Num'
import { DeviceShell } from './DeviceShell'

const W = 176
const H = 72
const HISTORY_SAMPLES = 60 // ten minutes observed
const AHEAD_SAMPLES = 30 // five minutes predicted

/** Inside count: observed as a solid line, then on as a dashed forecast with its band to the 5 minute value. */
function InsideSpark({ snap, uncertain }: { snap: Snapshot; uncertain: boolean }): ReactNode {
  const s = snap.store
  const history = snap.series.inside.slice(-HISTORY_SAMPLES)
  // The series is sampled every 10 s; the live count is the true end of the observed line.
  const observed = [...history, s.inside]
  const span = HISTORY_SAMPLES + AHEAD_SAMPLES
  const top = Math.max(s.capacity, s.forecastHi, ...observed) * 1.1
  const x = (i: number): number => (i / span) * W
  const y = (v: number): number => H - 3 - (Math.max(0, v) / top) * (H - 9)
  const start = HISTORY_SAMPLES - (observed.length - 1)
  const line = observed.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(start + i).toFixed(1)} ${y(v).toFixed(1)}`).join('')
  const nowX = x(HISTORY_SAMPLES)
  const nowY = y(s.inside)

  return (
    <svg className={`of-spark${uncertain ? ' is-uncertain' : ''}`} width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden focusable={false}>
      <line className="of-spark__cap" x1="0" x2={W} y1={y(s.capacity)} y2={y(s.capacity)} />
      <path className="of-spark__band" d={`M${nowX} ${nowY}L${W} ${y(s.forecastHi).toFixed(1)}L${W} ${y(s.forecastLo).toFixed(1)}Z`} />
      <path className="of-spark__line" d={line} />
      <line className="of-spark__ahead" x1={nowX} y1={nowY} x2={W - 3} y2={y(s.forecast5)} />
      <circle className="of-spark__now" cx={nowX} cy={nowY} r="3.2" />
      <circle className="of-spark__end" cx={W - 3.5} cy={y(s.forecast5)} r="3" />
    </svg>
  )
}

/** The manager screen at the entrance: how full, how fast it is filling, and where it will be in five minutes. */
export function EnterDevice(): ReactNode {
  const snap = useSnap()
  const s = snap.store
  const look = stageLook(snap, 'enter')
  return (
    <DeviceShell stage="enter" name="Store" look={look}>
      <div className="of-enter__top">
        <CountRing count={s.inside} capacity={s.capacity} look={look} size={124} forecast={s.forecast5} />
        <div className="of-enter__rates" aria-label={`${s.inPerMin} in and ${s.outPerMin} out per minute`}>
          <span className="of-enter__rate" data-tip="Entering per minute" data-tip-pos="right">
            <Ico icon={LogIn} size={18} />{look.uncertain ? <span className="of-num">{DASH}</span> : <Num className="of-num" value={s.inPerMin} />}
          </span>
          <span className="of-enter__rate" data-tip="Leaving per minute" data-tip-pos="right">
            <Ico icon={LogOut} size={18} />{look.uncertain ? <span className="of-num">{DASH}</span> : <Num className="of-num" value={s.outPerMin} />}
          </span>
          <span className="of-label">/ min</span>
        </div>
      </div>
      <div className="of-enter__ahead" aria-label={`Forecast ${Math.round(s.forecast5)} in 5 minutes, between ${Math.round(s.forecastLo)} and ${Math.round(s.forecastHi)}`}>
        <InsideSpark snap={snap} uncertain={look.uncertain} />
        <div className="of-enter__readout">
          <Num className="of-num of-enter__f5" value={s.forecast5} />
          <span className="of-label">+5 min</span>
          <span className="of-label of-faint">{Math.round(s.forecastLo)}{DASH}{Math.round(s.forecastHi)}</span>
        </div>
      </div>
    </DeviceShell>
  )
}

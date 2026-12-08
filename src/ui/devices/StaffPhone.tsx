import { useRef, type ReactNode } from 'react'
import { BadgeCheck, Check, CircleCheck, Footprints } from 'lucide-react'
import { useApp } from '../../state/store'
import type { ActionId, Incident, Snapshot, StaffView } from '../../sim/types'
import { ACTIONS, TASK_GROUPS } from '../lib/copy'
import { phoneIncident } from '../lib/derive'
import { useSnap } from '../lib/hooks'
import { clamp, mmss } from '../lib/format'
import { Ico } from '../widgets/glyphs'

function routeLength(staff: StaffView): number {
  let from: [number, number] = [staff.x, staff.z]
  let total = 0
  for (const to of staff.route) {
    total += Math.hypot(to[0] - from[0], to[1] - from[1])
    from = to
  }
  return total
}

interface Walk { /** 0 at the start of the route, 1 on arrival. */ progress: number; /** Metres still to walk. */ leftM: number }

/** How far along the dispatch route someone is. The engine only gives what is left, so the longest seen is the whole. */
function useWalk(incident: Incident | null, who: StaffView | null): Walk {
  const longest = useRef<{ id: string; length: number }>({ id: '', length: 0 })
  if (!incident || !who) return { progress: 0, leftM: 0 }
  const left = routeLength(who)
  if (longest.current.id !== incident.id) longest.current = { id: incident.id, length: left }
  if (left > longest.current.length) longest.current = { id: incident.id, length: left }
  return { progress: longest.current.length > 0 ? clamp(1 - left / longest.current.length, 0, 1) : 1, leftM: left }
}

/** The training a task asks for, where the engine tracks one. Used to ring the people who could take it. */
const SKILL: Partial<Record<ActionId, 'cashier' | 'fitting'>> = { open_counter_3: 'cashier', assign_fitting_attendant: 'fitting' }

type Phase = 'new' | 'walking' | 'arrived' | 'done'
const PHASE_WORD: Record<Phase, string> = { new: 'New', walking: 'On the way', arrived: 'Arrived', done: 'Ready' }

function phaseOf(incident: Incident, walk: Walk): Phase {
  if (incident.status === 'dispatched') return 'new'
  if (incident.status !== 'accepted') return 'done'
  return walk.progress >= 1 ? 'arrived' : 'walking'
}

interface TaskProps { incident: Incident; walk: Walk }

/** The task as it lands on the staff phone: what to do, where, and the one answer that moves it on. */
function Task({ incident, walk }: TaskProps): ReactNode {
  const staffReply = useApp((s) => s.staffReply)
  const action = ACTIONS[incident.chosen ?? 'verify_on_floor']
  const verify = incident.chosen === 'verify_on_floor'
  const phase = phaseOf(incident, walk)

  return (
    <div className={`of-task of-task--${phase} of-in`} key={`${incident.id}-${incident.status}`}>
      <div className="of-task__head">
        <span className="of-task__icon"><Ico icon={phase === 'done' ? Check : action.icon} size={22} /></span>
        <span className={`of-pill ${phase === 'done' ? 'of-pill--ink' : 'of-pill--system'}`}>{PHASE_WORD[phase]}</span>
      </div>
      <span className="of-task__title">{action.name}</span>
      {/* The walk still to do, in metres: the task name already says where. */}
      {!verify && phase !== 'done' && (
        <div className={`of-task__walk${phase === 'new' ? '' : ' is-walking'}`} role="progressbar" aria-label="Walk to the task" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(walk.progress * 100)}>
          <Ico icon={Footprints} size={16} />
          <span className="of-task__route"><i style={{ width: `${(phase === 'new' ? 0 : walk.progress) * 100}%` }} /></span>
          {walk.leftM >= 1 ? <span className="of-task__dist">{Math.round(walk.leftM)} m</span> : <Ico icon={action.icon} size={16} />}
        </div>
      )}
      {phase === 'done' && incident.actionedAtS !== null && (
        <div className="of-task__done" aria-label={`In effect since ${mmss(incident.actionedAtS)}`}>
          <Ico icon={CircleCheck} size={16} /><span className="of-strong">{mmss(incident.actionedAtS)}</span>
        </div>
      )}
      {phase === 'new' && (
        <button type="button" className="of-btn of-btn--primary of-btn--block of-btn--lg" data-testid="staff-accept" onClick={() => staffReply(incident.id, 'accept')}>
          Accept
        </button>
      )}
      {/* No "ready" tap here: the engine puts the action into effect when the walker arrives, and a button that changed nothing would be a prop. */}
      {verify && phase !== 'new' && phase !== 'done' && (
        <div className="of-task__verdicts">
          <button type="button" className="of-btn of-btn--primary of-btn--block" data-testid="staff-confirm" onClick={() => staffReply(incident.id, 'confirm')}>Still there</button>
          <button type="button" className="of-btn of-btn--secondary of-btn--block" data-testid="staff-not-there" onClick={() => staffReply(incident.id, 'not_there')}>Not there</button>
          <button type="button" className="of-btn of-btn--text of-btn--block" data-testid="staff-cant-tell" onClick={() => staffReply(incident.id, 'cant_tell')}>Can&rsquo;t tell</button>
        </div>
      )}
    </div>
  )
}

interface PoolProps { snap: Snapshot; activeId: string | null; skill: 'cashier' | 'fitting' | null }

/** The shared pool of six, by role id and grouped by where each one is working. A ring marks who is trained for the task on screen. */
function Pool({ snap, activeId, skill }: PoolProps): ReactNode {
  return (
    <ul className="of-pool" aria-label="Staff pool">
      {TASK_GROUPS.map((g) => {
        const members = snap.staff.filter((s) => g.tasks.includes(s.task))
        if (!members.length) return null
        return (
          <li key={g.key} data-tip={g.tip} data-tip-pos="right">
            <span className="of-pool__icon"><Ico icon={g.icon} size={16} /></span>
            {members.map((s) => (
              <span key={s.id} className={`of-pool__chip${s.id === activeId ? ' is-active' : ''}${skill && s[skill] ? ' is-eligible' : ''}`}>{s.id}</span>
            ))}
          </li>
        )
      })}
    </ul>
  )
}

/** The task most recently carried out by someone, kept on the phone as a finished state until the next one arrives. */
function lastDone(snap: Snapshot): Incident | null {
  const done = snap.incidents.filter((i) => (i.status === 'actioned' || i.status === 'verified') && i.staffId && i.chosen && i.chosen !== 'no_action')
  return done.length ? done.reduce((a, b) => ((b.actionedAtS ?? 0) > (a.actionedAtS ?? 0) ? b : a)) : null
}

/** The staff phone: a dispatched task arrives here, is accepted here, and is answered here. */
export function StaffPhone(): ReactNode {
  const snap = useSnap()
  const incident = phoneIncident(snap) ?? lastDone(snap)
  const who = incident ? snap.staff.find((s) => s.incidentId === incident.id) ?? null : null
  const staffId = incident?.staffId ?? who?.id ?? null
  const walk = useWalk(incident, who)
  const skill = incident?.chosen ? SKILL[incident.chosen] ?? null : null
  const needs = incident ? ACTIONS[incident.chosen ?? 'verify_on_floor'].needs : ''

  return (
    <section className="of-phone of-in of-in--left" aria-label="Staff phone" data-panel="device" data-panel-fill="1">
      <div className="of-phone__screen">
        <div className="of-phone__status">
          <span className="of-strong">{mmss(snap.timeS)}</span>
          <span className="of-phone__island" />
          <span className="of-phone__battery" aria-hidden><i /></span>
        </div>
        {incident ? (
          <>
            <div className="of-phone__who">
              <span className="of-phone__avatar">{staffId ?? ''}</span>
              {needs && <span className="of-phone__needs of-label"><Ico icon={BadgeCheck} size={16} />{needs}</span>}
            </div>
            <Task incident={incident} walk={walk} />
          </>
        ) : (
          <div className="of-task of-task--idle">
            <span className="of-task__clear"><Ico icon={Check} size={30} /></span>
            <span className="of-strong">No task</span>
          </div>
        )}
        <Pool snap={snap} activeId={staffId} skill={skill} />
        <span className="of-phone__home" />
      </div>
    </section>
  )
}

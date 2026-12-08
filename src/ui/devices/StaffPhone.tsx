import { useRef, type ReactNode } from 'react'
import { BadgeCheck, CircleCheck, Footprints, Inbox } from 'lucide-react'
import { useApp } from '../../state/store'
import type { Incident, Snapshot, StaffView } from '../../sim/types'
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

/** How far along the dispatch route someone is. The engine only gives what is left, so the longest seen is the whole. */
function useRouteProgress(incident: Incident | null, who: StaffView | null): number {
  const longest = useRef<{ id: string; length: number }>({ id: '', length: 0 })
  if (!incident || !who) return 0
  const left = routeLength(who)
  if (longest.current.id !== incident.id) longest.current = { id: incident.id, length: left }
  if (left > longest.current.length) longest.current = { id: incident.id, length: left }
  return longest.current.length > 0 ? clamp(1 - left / longest.current.length, 0, 1) : 1
}

interface TaskProps { incident: Incident; staffId: string | null; progress: number }

/** The task as it lands on the staff phone: what to do, what it needs, and one clear answer. */
function Task({ incident, staffId, progress }: TaskProps): ReactNode {
  const staffReply = useApp((s) => s.staffReply)
  const action = ACTIONS[incident.chosen ?? 'verify_on_floor']
  const verify = incident.chosen === 'verify_on_floor'
  const accepted = incident.status === 'accepted'

  return (
    <div className="of-task of-in" key={`${incident.id}-${incident.status}`}>
      <div className="of-task__head">
        <span className="of-task__icon"><Ico icon={action.icon} size={20} /></span>
        {staffId && <span className="of-pill of-pill--system">{staffId}</span>}
      </div>
      <span className="of-task__title">{action.name}</span>
      {!accepted && <span className="of-task__needs of-label"><Ico icon={BadgeCheck} size={14} />{action.needs}</span>}
      {!verify && (
        <div className={`of-task__walk${accepted ? ' is-walking' : ''}`} role="progressbar" aria-label="Walk to the task" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
          <Ico icon={Footprints} size={16} />
          <span className="of-task__route"><i style={{ width: `${(accepted ? progress : 0) * 100}%` }} /></span>
          <Ico icon={action.icon} size={16} />
        </div>
      )}
      {!accepted && (
        <button type="button" className="of-btn of-btn--primary of-btn--block of-btn--lg" data-testid="staff-accept" onClick={() => staffReply(incident.id, 'accept')}>
          Accept
        </button>
      )}
      {accepted && verify && (
        <div className="of-task__verdicts">
          <button type="button" className="of-btn of-btn--primary of-btn--block" data-testid="staff-confirm" onClick={() => staffReply(incident.id, 'confirm')}>Still there</button>
          <button type="button" className="of-btn of-btn--secondary of-btn--block" data-testid="staff-not-there" onClick={() => staffReply(incident.id, 'not_there')}>Not there</button>
          <button type="button" className="of-btn of-btn--text of-btn--block" data-testid="staff-cant-tell" onClick={() => staffReply(incident.id, 'cant_tell')}>Can&rsquo;t tell</button>
        </div>
      )}
    </div>
  )
}

/** The shared pool of six, by role id and grouped by where each one is working. */
function Pool({ snap, activeId }: { snap: Snapshot; activeId: string | null }): ReactNode {
  return (
    <ul className="of-pool" aria-label="Staff pool">
      {TASK_GROUPS.map((g) => {
        const members = snap.staff.filter((s) => g.tasks.includes(s.task))
        if (!members.length) return null
        return (
          <li key={g.key} data-tip={g.tip} data-tip-pos="right">
            <span className="of-pool__icon"><Ico icon={g.icon} size={16} /></span>
            {members.map((s) => (
              <span key={s.id} className={`of-pool__chip${s.id === activeId || s.incidentId ? ' is-active' : ''}`}>{s.id}</span>
            ))}
          </li>
        )
      })}
    </ul>
  )
}

/** The staff phone: a dispatched task arrives here, is accepted here, and is answered here. */
export function StaffPhone(): ReactNode {
  const snap = useSnap()
  const incident = phoneIncident(snap)
  const who = incident ? snap.staff.find((s) => s.incidentId === incident.id) ?? null : null
  const staffId = incident?.staffId ?? who?.id ?? null
  const progress = useRouteProgress(incident, who)

  return (
    <section className="of-phone of-in of-in--left" aria-label="Staff phone" data-panel="device" data-panel-fill="1">
      <div className="of-phone__screen">
        <div className="of-phone__status">
          <span className="of-strong">{mmss(snap.timeS)}</span>
          <span className="of-phone__island" />
          <span className="of-phone__battery" aria-hidden><i /></span>
        </div>
        {incident ? <Task incident={incident} staffId={staffId} progress={progress} /> : (
          <div className="of-task of-task--idle" role="img" aria-label="No task waiting">
            <Ico icon={snap.staff.some((s) => s.incidentId) ? CircleCheck : Inbox} size={28} />
          </div>
        )}
        <Pool snap={snap} activeId={staffId} />
        <span className="of-phone__home" />
      </div>
    </section>
  )
}

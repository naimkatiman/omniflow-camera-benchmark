import { useRef, type ReactNode } from 'react'
import { BadgeCheck, Check, Footprints, Send, Signal, Undo2, UserRound, Zap } from 'lucide-react'
import { useApp } from '../../state/store'
import type { ActionId, Incident, Snapshot, StaffView } from '../../sim/types'
import { fallbackLeft, isOnSite } from '../lib/arrival'
import { ACTIONS, ACTIVE_WORD, TASK_GROUPS, incidentTitle } from '../lib/copy'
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

/** The training a task asks for, where the engine tracks one. Used to count the people who could take it. */
const SKILL: Partial<Record<ActionId, 'cashier' | 'fitting'>> = { open_counter_3: 'cashier', assign_fitting_attendant: 'fitting' }

type Phase = 'new' | 'declined' | 'walking' | 'arrived' | 'done'
const PHASE_WORD: Record<Phase, string> = { new: 'New', declined: 'Declined', walking: 'On the way', arrived: 'Arrived', done: ACTIVE_WORD }

function phaseOf(incident: Incident, onSite: boolean): Phase {
  if (incident.status === 'dispatched') return incident.declined ? 'declined' : 'new'
  if (incident.status !== 'accepted') return 'done'
  return onSite ? 'arrived' : 'walking'
}

const RING_PX = 30
const RING_STROKE = 3
const RING_R = (RING_PX - RING_STROKE) / 2
const RING_C = 2 * Math.PI * RING_R

interface CountdownProps { leftS: number; totalS: number }

/** What is left before the engine stops waiting for the tap and puts the task into effect by itself. */
function Countdown({ leftS, totalS }: CountdownProps): ReactNode {
  return (
    <span className="of-task__count" aria-hidden>
      <svg width={RING_PX} height={RING_PX} viewBox={`0 0 ${RING_PX} ${RING_PX}`} focusable={false}>
        <g transform={`rotate(-90 ${RING_PX / 2} ${RING_PX / 2})`} fill="none" stroke="currentColor" strokeWidth={RING_STROKE}>
          <circle cx={RING_PX / 2} cy={RING_PX / 2} r={RING_R} opacity={0.3} />
          <circle className="of-task__arc" cx={RING_PX / 2} cy={RING_PX / 2} r={RING_R} strokeLinecap="round" strokeDasharray={`${RING_C * clamp(leftS / totalS, 0, 1)} ${RING_C}`} />
        </g>
      </svg>
      <span className="of-task__secs">{Math.ceil(leftS)}</span>
    </span>
  )
}

interface TaskProps { incident: Incident; nowS: number; walk: Walk; /** Everyone sent is at the place of the task. */ onSite: boolean; /** Seconds until the engine acts without a tap, and out of how many. */ auto: CountdownProps | null }

const PHASE_PILL: Record<Phase, string> = { new: 'of-pill--system', declined: 'of-pill--line', walking: 'of-pill--system', arrived: 'of-pill--system', done: 'of-pill--ink' }

/**
 * The task as it lands on the staff phone: what to do, why, how long ago it was sent, and the answer that moves it
 * on. Every time on the phone is an age in min:sec, the same language as the alert's "Open": the run's elapsed
 * clock is not a time of day and is not shown here. A new task can be accepted or declined; a declined one stays
 * here, without answers, until the manager sends it elsewhere.
 */
function Task({ incident, nowS, walk, onSite, auto }: TaskProps): ReactNode {
  const staffReply = useApp((s) => s.staffReply)
  const action = ACTIONS[incident.chosen ?? 'verify_on_floor']
  const verify = incident.chosen === 'verify_on_floor'
  const phase = phaseOf(incident, onSite)
  const walking = phase === 'walking' || phase === 'arrived'
  const sentAgo = incident.decidedAtS === null ? null : mmss(Math.max(0, nowS - incident.decidedAtS))

  return (
    <div className={`of-task of-task--${phase} of-in`} key={`${incident.id}-${incident.status}-${incident.declined}`}>
      <div className="of-task__head">
        <span className="of-task__icon"><Ico icon={phase === 'done' ? Zap : action.icon} size={22} /></span>
        {/* A task nobody has answered yet is marked by its age, the way a notification is; after that by where it has got to. */}
        {phase === 'new' && sentAgo !== null
          ? <span className={`of-pill ${PHASE_PILL[phase]} of-task__age`} aria-label={`New. Sent ${sentAgo} ago`}><Ico icon={Send} size={14} />{sentAgo} ago</span>
          : <span className={`of-pill ${PHASE_PILL[phase]}`}>{PHASE_WORD[phase]}</span>}
      </div>
      <span className="of-task__title">{action.name}</span>
      {/* Why the task exists and how long ago the manager sent it: the alert's own title and an age. */}
      <div className="of-task__why">
        <span className="of-body">{incidentTitle(incident)}</span>
        {phase !== 'new' && sentAgo !== null && (
          <span className="of-label of-task__age" data-tip="Since the manager sent the task, min:sec" data-tip-pos="right">
            <Ico icon={Send} size={12} /><span className="of-strong">{sentAgo}</span> ago
          </span>
        )}
      </div>
      {/* The walk still to do, in metres, with the word that says so: the same number the route on the floor carries. */}
      {!verify && phase !== 'done' && (
        <div className={`of-task__walk${walking ? ' is-walking' : ''}`} role="progressbar" aria-label="Walk to the task" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(walk.progress * 100)} data-tip="Walk left to the task, metres" data-tip-pos="right">
          <Ico icon={Footprints} size={16} />
          <span className="of-task__route"><i style={{ width: `${(walking ? walk.progress : 0) * 100}%` }} /></span>
          {walk.leftM >= 1 ? <span className="of-task__dist">{Math.round(walk.leftM)} m<span className="of-label">to walk</span></span> : <Ico icon={action.icon} size={16} />}
        </div>
      )}
      {phase === 'done' && incident.actionedAtS !== null && (
        <div className="of-task__done" aria-label={`In effect for ${mmss(Math.max(0, nowS - incident.actionedAtS))}`}>
          <span className="of-label">For</span><span className="of-strong">{mmss(Math.max(0, nowS - incident.actionedAtS))}</span>
        </div>
      )}
      {phase === 'new' && (
        <div className="of-task__reply">
          <button type="button" className="of-btn of-btn--primary of-btn--lg" data-testid="staff-accept" onClick={() => staffReply(incident.id, 'accept')}>Accept</button>
          <button type="button" className="of-btn of-btn--secondary of-btn--lg" data-testid="staff-decline" data-tip="Hands the task back to the manager" data-tip-pos="above" onClick={() => staffReply(incident.id, 'decline')}>Decline</button>
        </div>
      )}
      {phase === 'declined' && (
        <div className="of-task__back"><Ico icon={Undo2} size={16} /><span className="of-label">With the manager</span></div>
      )}
      {/* Dead until they are there: the engine ignores the reply before arrival. Once there, the ring is the time left
          before the engine goes ahead without the tap, so the screen moves on either way. */}
      {!verify && walking && (
        <button
          type="button" className="of-btn of-btn--primary of-btn--block of-btn--lg of-task__ready" data-testid="staff-ready" disabled={phase !== 'arrived'}
          aria-label={auto ? `Ready. Takes effect by itself in about ${Math.ceil(auto.leftS)} seconds` : 'Ready'}
          data-tip={phase === 'arrived' ? 'Takes effect by itself when the ring runs out' : undefined} data-tip-pos="above"
          onClick={() => staffReply(incident.id, 'ready')}
        >
          Ready
          {phase === 'arrived' && auto && <Countdown leftS={auto.leftS} totalS={auto.totalS} />}
        </button>
      )}
      {verify && walking && (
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

/**
 * The shared pool of six, as a head count for each place people are working, each figure behind a head so it reads
 * as people. Role ids are in the tooltip: six
 * bare ids on a phone read as codes. An outline marks the place the person holding this phone is in.
 */
function Pool({ snap, activeId, skill }: PoolProps): ReactNode {
  return (
    <ul className="of-pool" aria-label="Staff pool">
      {TASK_GROUPS.map((g) => {
        const members = snap.staff.filter((s) => g.tasks.includes(s.task))
        if (!members.length) return null
        const trained = skill ? members.filter((s) => s[skill]).length : 0
        const tip = `${g.tip}: ${members.map((s) => s.id).join(', ')}${skill ? `. Trained for this task: ${trained}` : ''}`
        return (
          <li key={g.key} className={members.some((s) => s.id === activeId) ? 'is-mine' : ''} data-tip={tip} data-tip-pos="right">
            <Ico icon={g.icon} size={16} />
            <span className="of-label">{g.label}</span>
            {/* The figure is a head count, and says so with a head. */}
            <span className="of-pool__count"><Ico icon={UserRound} size={12} /><span className="of-num">{members.length}</span></span>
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
  const sent = incident ? snap.staff.filter((s) => s.incidentId === incident.id) : []
  // A task for two is on site when both are: the one still walking is the one to draw.
  const who = sent.find((s) => !isOnSite(s)) ?? sent[0] ?? null
  const onSite = sent.length > 0 && sent.every(isOnSite)
  const staffId = incident?.staffId ?? who?.id ?? null
  const walk = useWalk(incident, who)
  const auto = incident ? fallbackLeft(snap, incident) : null
  const skill = incident?.chosen ? SKILL[incident.chosen] ?? null : null
  const needs = incident ? ACTIONS[incident.chosen ?? 'verify_on_floor'].needs : ''

  return (
    <section className="of-phone of-in of-in--left" aria-label="Staff phone" data-panel="device" data-panel-grows="1">
      <div className="of-phone__screen">
        {/* No clock in the status bar: the run's elapsed time would read there as a time of day. */}
        <div className="of-phone__status">
          <Ico icon={Signal} size={14} />
          <span className="of-phone__island" />
          <span className="of-phone__battery" aria-hidden><i /></span>
        </div>
        {incident ? (
          <>
            <div className="of-phone__who">
              <span className="of-phone__avatar" data-tip="Staff role id. Staff are never named" data-tip-pos="right">{staffId ?? ''}</span>
              {needs && <span className="of-phone__needs of-label"><Ico icon={BadgeCheck} size={16} />{needs}</span>}
            </div>
            <Task incident={incident} nowS={snap.timeS} walk={walk} onSite={onSite} auto={auto} />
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

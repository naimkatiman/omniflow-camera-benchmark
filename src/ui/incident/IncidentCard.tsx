import { useState, type ReactNode } from 'react'
import { BadgeCheck, Check, Eye, Layers, Send, Timer, UserRoundCheck, Zap, type LucideIcon } from 'lucide-react'
import { useApp } from '../../state/store'
import type { ActionId, Incident, IncidentStatus, StageId } from '../../sim/types'
import { ACTIONS, FOLLOW_STEPS, confidenceWord, incidentTitle, stageIcon } from '../lib/copy'
import { isDecided, stopwatchS, type GlyphKind } from '../lib/derive'
import { DASH, mmss, tenths } from '../lib/format'
import { Ico, StateGlyph } from '../widgets/glyphs'
import { OptionList } from './OptionList'
import { Outcome, Receipt } from './Receipt'

const WATCH_S = 60
const STEP_ICON: Partial<Record<IncidentStatus, LucideIcon>> = { dispatched: Send, accepted: UserRoundCheck, actioned: Zap, verified: BadgeCheck }
const CLOSED_WORD: Partial<Record<IncidentStatus, string>> = { dismissed: 'Dismissed', cleared: 'Cleared' }

interface StageDiscProps { stage: StageId; kind: GlyphKind }

/** The stage icon with its state shape, the same pairing the journey rail uses. */
export function StageDisc({ stage, kind }: StageDiscProps): ReactNode {
  return (
    <span className="of-disc" data-kind={kind}>
      <Ico icon={stageIcon[stage]} size={18} />
      <span className="of-disc__dot"><StateGlyph kind={kind} size={14} /></span>
    </span>
  )
}

interface StopwatchProps { incident: Incident; nowS: number; /** The collapsed pill: min:sec, which needs no unit. */ compact?: boolean }

/** Runs from the alert being raised and freezes on the decision. Engine seconds, not a client clock. */
export function Stopwatch({ incident, nowS, compact = false }: StopwatchProps): ReactNode {
  const elapsed = stopwatchS(incident, nowS)
  const seconds = tenths(elapsed)
  if (isDecided(incident)) {
    // The frozen stopwatch with a tick: the same clock that ran in the title row, so it needs no sentence.
    return (
      <span className="of-watch is-frozen of-label" aria-label={`Decided in ${seconds} seconds`} data-tip="Time to decide" data-tip-pos="right">
        <Ico icon={Check} size={14} /><Ico icon={Timer} size={14} />{seconds} s
      </span>
    )
  }
  return (
    <span className="of-watch" role="timer" aria-label={`Waiting for a decision for ${seconds} seconds`}>
      <Ico icon={Timer} size={16} />
      {compact ? <span className="of-strong">{mmss(elapsed)}</span> : <><span className="of-strong">{seconds}</span> s</>}
    </span>
  )
}

function Evidence({ incident }: { incident: Incident }): ReactNode {
  const e = incident.evidence
  const hide = incident.withheld
  const chip = incident.confidence === 'high' ? 'of-pill--ink' : incident.confidence === 'likely' ? 'of-pill--line' : 'of-pill--uncertain'
  // A task nobody has accepted: the one fact is how long the phone has gone unanswered.
  if (incident.stage === 'staff') {
    return (
      <div className="of-ev">
        <span className="of-ev__item" data-tip="Since the task was sent" data-tip-pos="above">
          <span className="of-label">No reply</span><span className="of-num">{mmss(e.sustainedS)}</span>
        </span>
      </div>
    )
  }
  return (
    <div className="of-ev">
      {/* Two figures, each named. How long it has lasted is the stopwatch in the title row; a second timer here read as a third "14". */}
      <span className="of-ev__item" data-tip="People waiting" data-tip-pos="above">
        <span className="of-label">Queue</span><span className="of-num">{hide ? DASH : e.waiting}</span>
      </span>
      <span className="of-ev__item" data-tip="Share of the walkway width blocked" data-tip-pos="above">
        <span className="of-label">Walkway</span>
        <span className="of-ev__walk"><i style={{ width: hide ? 0 : `${Math.min(100, e.blockedPct)}%` }} /></span>
        <span className="of-num">{hide ? DASH : `${Math.round(e.blockedPct)}%`}</span>
      </span>
      <span className={`of-pill ${chip} of-ev__conf`} data-tip={`Rule: ${incident.rule.replace(/_/g, ' ')}${hide ? '' : `, sustained ${Math.round(e.sustainedS)} s`}`} data-tip-pos="above-end">
        {confidenceWord[incident.confidence]}
      </span>
    </div>
  )
}

/** After the decision: what was sent, to whom, how far it has got, and the forecast receipt. */
function Follow({ incident }: { incident: Incident }): ReactNode {
  const chosen = incident.chosen ? ACTIONS[incident.chosen] : null
  const at = FOLLOW_STEPS.findIndex((s) => s.status === incident.status)
  return (
    <>
      {chosen && (
        <div className="of-follow__what">
          <span className="of-opt__icon"><Ico icon={chosen.icon} size={18} /></span>
          <span className="of-opt__name">{chosen.name}</span>
          {incident.staffId && <span className="of-pill of-pill--system">{incident.staffId}</span>}
        </div>
      )}
      <ol className="of-steps" aria-label={`Status: ${FOLLOW_STEPS[at]?.word ?? ''}`}>
        {FOLLOW_STEPS.map((s, i) => (
          <li key={s.status} className={i < at ? 'is-done' : i === at ? 'is-current' : ''}>
            <span className="of-steps__node"><Ico icon={STEP_ICON[s.status] ?? Check} size={14} /></span>
            {i === at && <span className="of-steps__word of-label">{s.word}</span>}
          </li>
        ))}
      </ol>
      {incident.receipt && <Receipt receipt={incident.receipt} />}
      {incident.outcome && <Outcome outcome={incident.outcome} />}
    </>
  )
}

interface DecideProps { incident: Incident; nowS: number }

/** Before the decision: the scored options and the three answers a manager can give. */
function Decide({ incident, nowS }: DecideProps): ReactNode {
  const decide = useApp((s) => s.decide)
  const recommended = incident.options.find((o) => o.recommended && o.feasible) ?? incident.options.find((o) => o.feasible && o.id !== 'no_action')
  const [picked, setPicked] = useState<ActionId | null>(null)
  // A pick stays only while the engine still offers it as feasible; otherwise fall back to the recommendation.
  const selected = incident.options.find((o) => o.id === picked && o.feasible)?.id ?? recommended?.id ?? null
  const watching = incident.status === 'watching'
  // On a staff incident the action is the unanswered task again, sent to the next person. The engine scores nothing for it.
  const resend = incident.stage === 'staff'
  // The watch began when the manager chose it; without that time there is no honest countdown to show.
  const watchLeft = incident.decidedAtS === null ? null : Math.max(0, WATCH_S - (nowS - incident.decidedAtS))

  return (
    <>
      <OptionList options={incident.options} selected={selected} onSelect={setPicked} scored={!resend} />
      <div className="of-inc__actions">
        <button
          type="button" className="of-btn of-btn--primary of-inc__dispatch" data-testid="btn-dispatch" disabled={!selected}
          onClick={() => selected && decide(incident.id, 'dispatch', selected)}
        >
          <Ico icon={Send} size={16} />
          {resend ? 'Send to next' : 'Dispatch'}
        </button>
        {watching ? (
          <span className="of-inc__watching of-label" role="timer"><Ico icon={Eye} size={16} />{watchLeft === null ? 'Watching' : `${Math.ceil(watchLeft)} s`}</span>
        ) : (
          <button type="button" className="of-btn of-btn--secondary" data-testid="btn-watch" onClick={() => decide(incident.id, 'watch')}>
            Watch {WATCH_S} s
          </button>
        )}
        <button type="button" className="of-btn of-btn--text of-inc__dismiss" data-testid="btn-dismiss" onClick={() => decide(incident.id, 'dismiss')}>
          Not a problem
        </button>
      </div>
    </>
  )
}

/** Stale data: no recommendation is shown, and the only thing on offer is to send someone to look. */
function Withheld({ incident }: { incident: Incident }): ReactNode {
  const decide = useApp((s) => s.decide)
  return (
    <button
      type="button" className="of-btn of-btn--primary of-btn--block" data-testid="btn-dispatch"
      onClick={() => decide(incident.id, 'dispatch', 'verify_on_floor')}
    >
      <Ico icon={Eye} size={16} />
      Verify on floor
    </button>
  )
}

export interface IncidentCardProps {
  incident: Incident
  nowS: number
  kind: GlyphKind
  more: number
  onNext: () => void
}

/** The one incident card. It is mutated in place through its states; it never stacks. */
export function IncidentCard({ incident, nowS, kind, more, onNext }: IncidentCardProps): ReactNode {
  const waiting = incident.status === 'new' || incident.status === 'watching'
  const closedWord = CLOSED_WORD[incident.status]
  const uncertain = incident.withheld && waiting
  return (
    <article
      className={`of-inc of-card of-in of-in--right${uncertain ? ' of-inc--uncertain' : ''}${more > 0 ? ' has-stack' : ''}`}
      data-testid="incident-card" data-status={incident.status} aria-label={incidentTitle(incident)} data-panel="incident" data-panel-fill="1"
    >
      <header className="of-inc__head">
        <StageDisc stage={incident.stage} kind={uncertain ? 'uncertain' : kind} />
        <h2 className="of-inc__title">{incidentTitle(incident)}</h2>
        {more > 0 && (
          <button type="button" className="of-inc__stack" onClick={onNext} aria-label={`${more} more open. Show next`} data-tip="Next incident" data-tip-pos="left">
            <Ico icon={Layers} size={14} />{more}
          </button>
        )}
        {!isDecided(incident) && <Stopwatch incident={incident} nowS={nowS} />}
      </header>
      {waiting && <Evidence incident={incident} />}
      {closedWord && <span className="of-inc__closed of-label">{closedWord}</span>}
      {waiting && (uncertain ? <Withheld incident={incident} /> : <Decide incident={incident} nowS={nowS} />)}
      {!waiting && !closedWord && <Follow incident={incident} />}
      {isDecided(incident) && <Stopwatch incident={incident} nowS={nowS} />}
    </article>
  )
}

import { useState, type ReactNode } from 'react'
import { BadgeCheck, Check, Equal, Eye, Layers, Send, Timer, TimerOff, UserRound, Zap, type LucideIcon } from 'lucide-react'
import { useApp } from '../../state/store'
import type { ActionId, Incident, IncidentStatus, StageId } from '../../sim/types'
import { ACTIONS, FOLLOW_STEPS, METRIC, confidenceWord, followWord, incidentTitle, stageIcon, verdict } from '../lib/copy'
import { chasesDeclined, isDecided, stopwatchS, type GlyphKind } from '../lib/derive'
import { mmss } from '../lib/format'
import { useSnap } from '../lib/hooks'
import { Ico, StateGlyph } from '../widgets/glyphs'
import { OptionList } from './OptionList'
import { Outcome, Receipt } from './Receipt'

const WATCH_S = 60
const STEP_ICON: Partial<Record<IncidentStatus, LucideIcon>> = { dispatched: Send, accepted: UserRound, actioned: Zap, verified: BadgeCheck }
const CLOSED_WORD: Partial<Record<IncidentStatus, string>> = { dismissed: 'Dismissed', cleared: 'Cleared' }

interface StageDiscProps { stage: StageId; /** Null: the stage icon alone, with no state shape. */ kind: GlyphKind | null }

/** The stage icon with its state shape, the same pairing the journey rail uses. */
export function StageDisc({ stage, kind }: StageDiscProps): ReactNode {
  return (
    <span className="of-disc" data-kind={kind ?? undefined}>
      <Ico icon={stageIcon[stage]} size={18} />
      {kind && <span className="of-disc__dot"><StateGlyph kind={kind} size={14} /></span>}
    </span>
  )
}

/**
 * What the disc of an incident shows. While the manager has not answered it is the state of that part of the store,
 * except that an early warning raised while the place is still clear carries no shape: a green tick on an open
 * alert reads as "nothing to do". After the answer it is how the answer is going, so a warning shape never sits
 * beside "Worked": the system arrow while the action is on its way or in effect, a tick only when the engine found
 * that it worked.
 */
export function discKind(incident: Incident, stageKind: GlyphKind): GlyphKind | null {
  if (incident.withheld && !isDecided(incident)) return 'uncertain'
  if (!isDecided(incident)) return stageKind === 'clear' ? null : stageKind
  const worked = verdict(incident)
  if (worked === null) return 'active'
  return worked ? 'clear' : 'idle'
}

interface StopwatchProps { incident: Incident; nowS: number }

/** The one name of the decision clock, running or stopped. */
const CLOCK_WORD = 'Decision'

/**
 * The decision clock under one name. It runs from the alert in full ink; once the manager has answered it stops on
 * the answer, greyed, with a stopped-timer icon. Engine seconds, not a client clock.
 */
export function Stopwatch({ incident, nowS }: StopwatchProps): ReactNode {
  const elapsed = stopwatchS(incident, nowS)
  if (isDecided(incident)) {
    return (
      <span className="of-watch is-frozen" aria-label={`Decided in ${Math.round(elapsed)} seconds`} data-tip="Time from alert to decision, min:sec" data-tip-pos="above">
        <Ico icon={TimerOff} size={14} /><span className="of-label">{CLOCK_WORD}</span><span className="of-strong">{mmss(elapsed)}</span>
      </span>
    )
  }
  return (
    <span className="of-watch" role="timer" aria-label={`Waiting for a decision for ${Math.round(elapsed)} seconds`} data-tip="Time since the alert, min:sec" data-tip-pos="above">
      <Ico icon={Timer} size={14} /><span className="of-label">{CLOCK_WORD}</span><span className="of-strong">{mmss(elapsed)}</span>
    </span>
  )
}

/**
 * How sure the engine is that the alert is real. The figures behind it (people counted, share taken) are in the
 * tooltip: the device card of the same stage is always open beside the full alert and already shows them, so
 * printing them here put the same number on the screen twice under a second name.
 */
function Confidence({ incident }: { incident: Incident }): ReactNode {
  const e = incident.evidence
  const chip = incident.confidence === 'high' ? 'of-pill--ink' : incident.confidence === 'likely' ? 'of-pill--line' : 'of-pill--uncertain'
  const facts = incident.withheld ? '' : `. ${METRIC[incident.stage]} ${e.waiting}, sustained ${Math.round(e.sustainedS)} s`
  return (
    <span className={`of-pill ${chip}`} data-tip={`Rule: ${incident.rule.replace(/_/g, ' ')}${facts}`} data-tip-pos="right">
      {confidenceWord[incident.confidence]}
    </span>
  )
}

/** A task nobody has accepted: the one fact is how long it has waited since it was sent, refused or unanswered. */
function NoReply({ incident }: { incident: Incident }): ReactNode {
  const declined = chasesDeclined(useSnap(), incident)
  return (
    <div className="of-ev">
      <span className="of-ev__item" data-tip={declined ? 'Declined on the phone. Time since the task was sent' : 'Since the task was sent'} data-tip-pos="above">
        <span className="of-label">{declined ? 'Declined, waiting' : 'No reply'}</span><span className="of-num">{mmss(incident.evidence.sustainedS)}</span>
      </span>
    </div>
  )
}

/** After the decision: what was sent, to whom, how far it has got, and the forecast receipt. */
function Follow({ incident }: { incident: Incident }): ReactNode {
  const chosen = incident.chosen ? ACTIONS[incident.chosen] : null
  const at = FOLLOW_STEPS.findIndex((s) => s.status === incident.status)
  const worked = verdict(incident)
  const word = followWord(incident)
  // Who it went to matters while they are on the way; once the action is in effect the row is about the action.
  const onTheWay = incident.status === 'dispatched' || incident.status === 'accepted'
  return (
    <>
      {chosen && (
        <div className="of-follow__what">
          <span className="of-opt__icon"><Ico icon={chosen.icon} size={18} /></span>
          <span className="of-opt__name">{chosen.name}</span>
          {incident.staffId && onTheWay && (
            <span className="of-pill of-pill--system of-follow__who" data-tip="Staff member it was sent to" data-tip-pos="above-end"><Ico icon={UserRound} size={14} />{incident.staffId}</span>
          )}
        </div>
      )}
      <ol className={`of-steps${worked === false ? ' is-flat' : ''}`} aria-label={`Status: ${word ?? ''}`}>
        {FOLLOW_STEPS.map((s, i) => {
          // The last step carries a tick only when the engine found the action improved its measure.
          const icon = s.status === 'verified' && i === at && worked !== true ? (worked === false ? Equal : Eye) : STEP_ICON[s.status] ?? Check
          return (
            <li key={s.status} className={i < at ? 'is-done' : i === at ? 'is-current' : ''} data-tip={s.word} data-tip-pos="above">
              <span className="of-steps__node"><Ico icon={icon} size={14} /></span>
              {i === at && <span className="of-steps__word of-label">{word}</span>}
            </li>
          )
        })}
      </ol>
      {incident.receipt && <Receipt receipt={incident.receipt} stage={incident.stage} fromS={incident.decidedAtS} />}
      {incident.outcome && <Outcome outcome={incident.outcome} incident={incident} />}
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
      {resend && <NoReply incident={incident} />}
      <OptionList incident={incident} selected={selected} onSelect={setPicked} scored={!resend} lead={resend ? null : <Confidence incident={incident} />} />
      <div className="of-inc__actions">
        <button
          type="button" className="of-btn of-btn--primary of-inc__dispatch" data-testid="btn-dispatch" disabled={!selected}
          onClick={() => selected && decide(incident.id, 'dispatch', selected)}
        >
          <Ico icon={Send} size={16} />
          {resend ? 'Send to next' : 'Dispatch'}
        </button>
        {watching ? (
          <span className="of-inc__watching of-label" role="timer" data-tip="Time until the alert returns, min:sec" data-tip-pos="above"><Ico icon={Eye} size={16} />{watchLeft === null ? 'Watching' : mmss(Math.ceil(watchLeft))}</span>
        ) : (
          <button type="button" className="of-btn of-btn--secondary" data-testid="btn-watch" data-tip="Leave it for a minute, then ask again" data-tip-pos="above" onClick={() => decide(incident.id, 'watch')}>
            Watch {mmss(WATCH_S)}
          </button>
        )}
        <button type="button" className="of-btn of-btn--text of-inc__dismiss" data-testid="btn-dismiss" onClick={() => decide(incident.id, 'dismiss')}>
          Dismiss
        </button>
      </div>
    </>
  )
}

/** Stale data: no recommendation is shown, and the only thing on offer is to send someone to look. */
function Withheld({ incident }: { incident: Incident }): ReactNode {
  const decide = useApp((s) => s.decide)
  return (
    <>
      <div className="of-ev"><Confidence incident={incident} /></div>
      <button
        type="button" className="of-btn of-btn--primary of-btn--block" data-testid="btn-dispatch"
        onClick={() => decide(incident.id, 'dispatch', 'verify_on_floor')}
      >
        <Ico icon={Eye} size={16} />
        Verify on floor
      </button>
    </>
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
  // The clock stays under the title until the action is in effect; after that the card is about the outcome.
  const clocked = waiting || closedWord !== undefined || incident.status === 'dispatched' || incident.status === 'accepted'
  return (
    <article
      className={`of-inc of-card of-in of-in--right${uncertain ? ' of-inc--uncertain' : ''}`}
      data-testid="incident-card" data-status={incident.status} aria-label={incidentTitle(incident)} data-panel="incident" data-panel-grows="1"
    >
      <header className="of-inc__head">
        <StageDisc stage={incident.stage} kind={discKind(incident, kind)} />
        <div className="of-inc__text">
          <h2 className="of-inc__title">{incidentTitle(incident)}</h2>
          {clocked && <Stopwatch incident={incident} nowS={nowS} />}
        </div>
        {more > 0 && (
          <button type="button" className="of-inc__stack" onClick={onNext} aria-label={`${more} more open. Show next`} data-tip="Next incident" data-tip-pos="left">
            <Ico icon={Layers} size={14} />{more}
          </button>
        )}
      </header>
      {closedWord && <span className="of-inc__closed of-label">{closedWord}</span>}
      {waiting && (uncertain ? <Withheld incident={incident} /> : <Decide incident={incident} nowS={nowS} />)}
      {!waiting && !closedWord && <Follow incident={incident} />}
    </article>
  )
}

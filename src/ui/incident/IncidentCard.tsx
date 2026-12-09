import { useState, type ReactNode } from 'react'
import { AlarmClock, BadgeCheck, Check, ChevronLeft, Equal, Eye, History, Layers, Pause, Send, UserRound, X, Zap, type LucideIcon } from 'lucide-react'
import { useApp } from '../../state/store'
import type { ActionId, Incident, IncidentStatus, StageId } from '../../sim/types'
import { ACTIONS, FOLLOW_STEPS, METRIC, confidenceWord, followWord, incidentTitle, ruleWords, stageIcon, verdict } from '../lib/copy'
import { chasesDeclined, isDecided, isOnHold, openForS, type GlyphKind } from '../lib/derive'
import { mmss } from '../lib/format'
import { useSnap } from '../lib/hooks'
import { Ico, StateGlyph } from '../widgets/glyphs'
import { OptionList } from './OptionList'
import { Outcome, Receipt } from './Receipt'

const WATCH_S = 60
/** A snoozed alert: the word on its one-line form, and the name of the countdown in the card. */
export const SNOOZED_WORD = 'Snoozed'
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

interface AgeProps { incident: Incident; nowS: number }

/** The one word for an alert's age, on the one-line alert and on the card. */
const OPEN_WORD = 'Open'

/**
 * How long the alert has been open. It counts up, so it carries the word and the icon of an age and never those of
 * a deadline. Once the manager has answered it stops on the answer and says so. While the link is lost it stops at
 * the newest count that arrived, greyed, with a pause mark. Engine seconds, not a client clock.
 */
export function AlertAge({ incident, nowS }: AgeProps): ReactNode {
  const dataAgeS = useSnap().link.ageS
  const elapsed = openForS(incident, nowS, dataAgeS)
  if (isDecided(incident)) {
    return (
      <span className="of-watch is-frozen" aria-label={`Decided in ${Math.round(elapsed)} seconds`} data-tip="Time from alert to decision, min:sec" data-tip-pos="above">
        <Ico icon={Check} size={14} /><span className="of-label">Decided in</span><span className="of-strong">{mmss(elapsed)}</span>
      </span>
    )
  }
  if (isOnHold(incident)) {
    return (
      <span className="of-watch is-frozen" aria-label={`Open for ${Math.round(elapsed)} seconds at the last count. On hold while the data is stale`} data-tip="Age at the last count, min:sec. On hold until counts return" data-tip-pos="above">
        <Ico icon={Pause} size={14} /><span className="of-label">{OPEN_WORD}</span><span className="of-strong">{mmss(elapsed)}</span>
      </span>
    )
  }
  return (
    <span className="of-watch" role="timer" aria-label={`Open for ${Math.round(elapsed)} seconds, waiting for a decision`} data-tip="Time since the alert, min:sec" data-tip-pos="above">
      <Ico icon={History} size={14} /><span className="of-label">{OPEN_WORD}</span><span className="of-strong">{mmss(elapsed)}</span>
    </span>
  )
}

/**
 * How sure the engine is that the alert is real, with what the word rests on: how long the condition has held (the
 * engine moves from likely to confident as it holds, src/sim/rules.ts). The count behind it is in the tooltip: the
 * device card of the same stage is always open beside the full alert and already shows it.
 */
function Confidence({ incident }: { incident: Incident }): ReactNode {
  const e = incident.evidence
  const chip = incident.confidence === 'high' ? 'of-pill--ink' : incident.confidence === 'likely' ? 'of-pill--line' : 'of-pill--uncertain'
  const facts = incident.withheld ? '' : `. ${METRIC[incident.stage]} ${e.waiting}, held for ${Math.round(e.sustainedS)} s`
  return (
    <span className="of-conf" data-tip={`Rule: ${incident.rule.replace(/_/g, ' ')}${facts}`} data-tip-pos="right">
      <span className={`of-pill ${chip}`}>{confidenceWord[incident.confidence]}</span>
      {!incident.withheld && <span className="of-conf__basis of-label">held<span className="of-strong">{mmss(e.sustainedS)}</span></span>}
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
  const worked = verdict(incident)
  // A checked alert that has since cleared stays on its last step, where the verdict is.
  const at = FOLLOW_STEPS.findIndex((s) => s.status === (worked === null ? incident.status : 'verified'))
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
            <li key={s.status} className={i < at ? 'is-done' : i === at ? 'is-current' : ''}>
              <span className="of-steps__node"><Ico icon={icon} size={14} /></span>
              {/* Every step is named; the current one takes the engine's verdict once there is one. */}
              <span className="of-steps__word of-label">{i === at ? word : s.word}</span>
            </li>
          )
        })}
      </ol>
      {incident.receipt && <Receipt receipt={incident.receipt} stage={incident.stage} />}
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
          <span className="of-inc__watching of-label" role="timer" aria-label="Snoozed. Time until the alert asks again" data-tip="Asks again in min:sec" data-tip-pos="above"><Ico icon={AlarmClock} size={16} />{watchLeft === null ? SNOOZED_WORD : mmss(Math.ceil(watchLeft))}</span>
        ) : (
          <button type="button" className="of-btn of-btn--secondary of-inc__snooze" data-testid="btn-watch" aria-label={`Snooze for ${WATCH_S} seconds, then ask again`} data-tip="Ask again in a minute" data-tip-pos="above" onClick={() => decide(incident.id, 'watch')}>
            <Ico icon={AlarmClock} size={16} />Snooze {mmss(WATCH_S)}
          </button>
        )}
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
  const decide = useApp((s) => s.decide)
  const setStage = useApp((s) => s.setStage)
  const waiting = incident.status === 'new' || incident.status === 'watching'
  // An alert that cleared after its check leaves on the check's result, not on the word for an alert nobody acted on.
  const closedWord = verdict(incident) === null ? CLOSED_WORD[incident.status] : undefined
  const uncertain = incident.withheld && waiting
  // The clock stays under the title until the action is in effect; after that the card is about the outcome.
  const clocked = waiting || closedWord !== undefined || incident.status === 'dispatched' || incident.status === 'accepted'
  // The walkway rule's words carry the "Alert at" setting of this run, so the card and the control agree.
  const spillThreshold = useApp((s) => s.spillThreshold)
  const rule = ruleWords(incident.rule, spillThreshold)
  return (
    <article
      className={`of-inc of-card of-in of-in--right${uncertain ? ' of-inc--uncertain' : ''}`}
      data-testid="incident-card" data-status={incident.status} aria-label={incidentTitle(incident)} data-panel="incident" data-panel-grows="1"
    >
      <header className="of-inc__head">
        {/* A phone has no rail beside the open card: this folds it back to its one-line alert. Wider screens hide it. */}
        <button type="button" className="of-iconbtn of-inc__back" aria-label="Back to the overview" onClick={() => setStage(null)}>
          <Ico icon={ChevronLeft} size={18} />
        </button>
        <StageDisc stage={incident.stage} kind={discKind(incident, kind)} />
        <div className="of-inc__text">
          <h2 className="of-inc__title">{incidentTitle(incident)}</h2>
          {clocked && <AlertAge incident={incident} nowS={nowS} />}
          {clocked && rule && <span className="of-label of-inc__rule">{rule}</span>}
        </div>
        {more > 0 && (
          <button type="button" className="of-inc__stack" onClick={onNext} aria-label={`${more} more open. Show next`} data-tip="Next incident" data-tip-pos="left">
            <Ico icon={Layers} size={14} />{more}
          </button>
        )}
        {/* Dismissing is closing the alert: the card's own close mark, not a third button under the two answers. */}
        {waiting && !uncertain && (
          <button type="button" className="of-iconbtn of-inc__dismiss" data-testid="btn-dismiss" aria-label="Dismiss this alert" data-tip="Dismiss" data-tip-pos="left" onClick={() => decide(incident.id, 'dismiss')}>
            <Ico icon={X} size={16} />
          </button>
        )}
      </header>
      {closedWord && <span className="of-inc__closed of-label">{closedWord}</span>}
      {waiting && (uncertain ? <Withheld incident={incident} /> : <Decide incident={incident} nowS={nowS} />)}
      {!waiting && !closedWord && <Follow incident={incident} />}
    </article>
  )
}

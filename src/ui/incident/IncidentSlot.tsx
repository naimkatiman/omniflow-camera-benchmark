import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronRight, Layers } from 'lucide-react'
import { useApp } from '../../state/store'
import type { Incident, IncidentStatus } from '../../sim/types'
import { FOLLOW_STEPS, confidenceWord, incidentTitle } from '../lib/copy'
import { isOpen, pickIncident, stageLook } from '../lib/derive'
import { useSnap } from '../lib/hooks'
import { Ico } from '../widgets/glyphs'
import { IncidentCard, StageDisc, Stopwatch } from './IncidentCard'

/** How long a dismissed or cleared card stays up, so the frozen stopwatch can be read before it leaves. */
const LINGER_MS = 3600

function pillWord(incident: Incident): string | null {
  if (incident.status === 'watching') return 'Watching'
  return FOLLOW_STEPS.find((s) => s.status === incident.status)?.word ?? null
}

/**
 * The single incident slot in the right column. With the incident's own stage
 * selected it is the full card; otherwise it is a one-line alert that jumps to
 * that stage when pressed, so the overview stays quiet.
 */
export function IncidentSlot(): ReactNode {
  const snap = useSnap()
  const stage = useApp((s) => s.stage)
  const panel = useApp((s) => s.panel)
  const setStage = useApp((s) => s.setStage)
  const setPanel = useApp((s) => s.setPanel)
  const pick = pickIncident(snap, stage)

  // Remember the card that was just closed by a decision, and keep it up for a moment.
  const shownId = useRef<string | null>(null)
  const lastStatus = useRef<Map<string, IncidentStatus>>(new Map())
  const [lingerId, setLingerId] = useState<string | null>(null)
  useEffect(() => {
    let closedNow: string | null = null
    for (const i of snap.incidents) {
      const before = lastStatus.current.get(i.id)
      if (before && isOpen(before) && !isOpen(i.status) && i.id === shownId.current) closedNow = i.id
      lastStatus.current.set(i.id, i.status)
    }
    if (closedNow) setLingerId(closedNow)
  }, [snap.incidents])
  useEffect(() => {
    if (!lingerId) return
    const timer = window.setTimeout(() => setLingerId(null), LINGER_MS)
    return () => window.clearTimeout(timer)
  }, [lingerId])

  const lingering = lingerId ? snap.incidents.find((i) => i.id === lingerId && !isOpen(i.status)) : undefined
  const incident = lingering ?? pick.incident
  const full = lingering ? true : pick.full && panel !== 'link'
  // Declared after the status effect on purpose: that one must still see the card shown before this render.
  useEffect(() => {
    shownId.current = incident && full ? incident.id : null
  })
  if (!incident) return null

  const kind = stageLook(snap, incident.stage).kind
  if (full) {
    return (
      <IncidentCard
        key={incident.id} incident={incident} nowS={snap.timeS} kind={kind} more={lingering ? 0 : pick.more}
        onNext={() => pick.nextStage && setStage(pick.nextStage)}
      />
    )
  }

  const word = pillWord(incident)
  const open = (): void => {
    setPanel(null)
    setStage(incident.stage)
  }
  return (
    <button
      key={incident.id} type="button" data-testid="incident-card" data-status={incident.status} data-panel="incident"
      className={`of-incpill of-card of-in of-in--right${incident.withheld ? ' of-inc--uncertain' : ''}`}
      aria-label={`${incidentTitle(incident)}. Open`} onClick={open}
    >
      <StageDisc stage={incident.stage} kind={incident.withheld ? 'uncertain' : kind} />
      <span className="of-incpill__text">
        <span className="of-inc__title">{incidentTitle(incident)}</span>
        <span className="of-incpill__sub">
          {incident.withheld ? <span className="of-label">{confidenceWord.uncertain}</span>
            : word ? <span className="of-label of-incpill__status">{word}</span>
              : <Stopwatch incident={incident} nowS={snap.timeS} compact />}
        </span>
      </span>
      {pick.more > 0 && <span className="of-inc__stack"><Ico icon={Layers} size={14} />{pick.more}</span>}
      <Ico icon={ChevronRight} size={18} className="of-faint" />
    </button>
  )
}

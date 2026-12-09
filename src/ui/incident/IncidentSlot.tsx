import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronRight, Layers } from 'lucide-react'
import { useApp } from '../../state/store'
import type { Incident, IncidentStatus } from '../../sim/types'
import { followWord, incidentTitle, verdict } from '../lib/copy'
import { isOpen, pickIncident, stageLook } from '../lib/derive'
import { useSnap } from '../lib/hooks'
import { Ico } from '../widgets/glyphs'
import { AlertAge, IncidentCard, SNOOZED_WORD, StageDisc, discKind } from './IncidentCard'

/** How long a dismissed or cleared card stays up, so the frozen stopwatch or the verdict can be read before it leaves. */
const LINGER_MS = 3600

/** The incident in the slot, and whether it had the whole card. */
interface Shown { id: string; full: boolean }

function pillWord(incident: Incident): string | null {
  if (incident.status === 'watching') return SNOOZED_WORD
  return followWord(incident)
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

  // Remember what was just closed, and keep it up for a moment: the full card after a decision, and either form
  // when a check cleared the alert, so its verdict can be read on the overview too.
  const shown = useRef<Shown | null>(null)
  const lastStatus = useRef<Map<string, IncidentStatus>>(new Map())
  const [linger, setLinger] = useState<Shown | null>(null)
  useEffect(() => {
    let closedNow: Shown | null = null
    for (const i of snap.incidents) {
      const before = lastStatus.current.get(i.id)
      const was = shown.current
      if (before && isOpen(before) && !isOpen(i.status) && was?.id === i.id && (was.full || verdict(i) !== null)) closedNow = was
      lastStatus.current.set(i.id, i.status)
    }
    if (closedNow) setLinger(closedNow)
  }, [snap.incidents])
  useEffect(() => {
    if (!linger) return
    const timer = window.setTimeout(() => setLinger(null), LINGER_MS)
    return () => window.clearTimeout(timer)
  }, [linger])

  const lingering = linger ? snap.incidents.find((i) => i.id === linger.id && !isOpen(i.status)) : undefined
  const incident = lingering ?? pick.incident
  const full = lingering && linger ? linger.full : pick.full && panel !== 'link'
  const more = lingering ? 0 : pick.more
  // Declared after the status effect on purpose: that one must still see what was shown before this render.
  useEffect(() => {
    shown.current = incident ? { id: incident.id, full } : null
  })
  if (!incident) return null

  const look = stageLook(snap, incident.stage)
  if (full) {
    return (
      <IncidentCard
        key={incident.id} incident={incident} nowS={snap.timeS} kind={look.kind} more={more}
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
      <StageDisc stage={incident.stage} kind={discKind(incident, look.kind)} />
      <span className="of-incpill__text">
        <span className="of-inc__title">{incidentTitle(incident)}</span>
        <span className="of-incpill__sub">
          {/* Data too old to act on is the hatched card and the question mark on its disc; the words for it are in the header chip, once. */}
          {word ? <span className="of-label of-incpill__status">{word}</span> : <AlertAge incident={incident} nowS={snap.timeS} />}
        </span>
      </span>
      {more > 0 && <span className="of-inc__stack"><Ico icon={Layers} size={14} />{more}</span>}
      <Ico icon={ChevronRight} size={18} className="of-faint" />
    </button>
  )
}

import type { ReactNode } from 'react'
import { useTicked } from '../lib/hooks'

interface NumProps {
  value: number
  /** Turns the ticking value into text. Defaults to a rounded integer. */
  format?: (v: number) => string
  className?: string
}

/** A numeral that ticks to its new value. */
export function Num({ value, format, className }: NumProps): ReactNode {
  const shown = useTicked(value)
  return <span className={className}>{format ? format(shown) : Math.round(shown)}</span>
}

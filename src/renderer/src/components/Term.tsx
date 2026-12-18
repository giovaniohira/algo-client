import { useEffect, useMemo } from 'react'
import { submissionCalendarHeatmap } from '../lib/submission-calendar'

const BAR_WIDTH = 24

/** Text bar like `████████░░░░`, sized against max. */
export function AsciiBar({ value, max, tone }: { value: number; max: number; tone: string }) {
  const filled = max > 0 ? Math.min(BAR_WIDTH, Math.max(value > 0 ? 1 : 0, Math.round((value / max) * BAR_WIDTH))) : 0
  return (
    <span aria-hidden="true">
      <span className={tone}>{'█'.repeat(filled)}</span>
      <span className="term-bar-rest">{'░'.repeat(BAR_WIDTH - filled)}</span>
    </span>
  )
}

export function DiffStats({
  easy,
  medium,
  hard,
  total
}: {
  easy: number
  medium: number
  hard: number
  total?: number
}) {
  const max = Math.max(easy, medium, hard, 1)
  const solved = easy + medium + hard
  const pad = (n: number) => String(n).padStart(5)
  return (
    <pre className="term-pre" aria-label={`${easy} easy, ${medium} medium, ${hard} hard`}>
      {'easy    '}
      <AsciiBar value={easy} max={max} tone="t-easy" />
      {pad(easy)}
      {'\nmedium  '}
      <AsciiBar value={medium} max={max} tone="t-medium" />
      {pad(medium)}
      {'\nhard    '}
      <AsciiBar value={hard} max={max} tone="t-hard" />
      {pad(hard)}
      {'\n'}
      <span className="term-muted">
        {total
          ? `total   ${solved} / ${total}  (${((solved / total) * 100).toFixed(1)}%)`
          : `total   ${solved}`}
      </span>
    </pre>
  )
}

/** Submission heatmap; `weeks` trims to the most recent N columns. */
export function Heatmap({ calendar, weeks = 52 }: { calendar: string; weeks?: number }) {
  const cols = useMemo(() => submissionCalendarHeatmap(calendar).slice(-weeks), [calendar, weeks])
  const max = useMemo(() => Math.max(1, ...cols.flat()), [cols])
  return (
    <div className="term-heatmap" aria-label={`Activity, last ${weeks} weeks`}>
      {cols.map((col, wi) => (
        <div key={wi} className="term-heatmap-col">
          {col.map((n, di) => (
            <span
              key={di}
              className="term-heatmap-cell"
              data-level={n === 0 ? 0 : n / max < 0.34 ? 1 : n / max < 0.67 ? 2 : 3}
              title={n > 0 ? `${n} submission${n === 1 ? '' : 's'}` : undefined}
            />
          ))}
        </div>
      ))}
    </div>
  )
}

/** Single-key shortcuts, ignored while typing in a field or holding a modifier. */
export function useKeys(map: Record<string, () => void>) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
      const fn = map[e.key]
      if (!fn) return
      e.preventDefault()
      fn()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [map])
}

export function diffTone(d: string): string {
  const n = d.toLowerCase()
  if (n === 'easy') return 't-easy'
  if (n === 'hard') return 't-hard'
  return 't-medium'
}

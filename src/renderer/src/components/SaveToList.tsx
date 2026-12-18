import { useEffect, useRef, useState } from 'react'
import type { FavoriteList } from '../../../preload/index.d'
import { api } from '../lib/api'

interface Props {
  slug: string
}

type Row = FavoriteList & { has: boolean; busy: boolean }

/** ☆ button that adds/removes the current problem from the user's LeetCode lists. */
export function SaveToList({ slug }: Props) {
  const [open, setOpen] = useState(false)
  const [rows, setRows] = useState<Row[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setOpen(false)
    setRows(null)
  }, [slug])

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    window.addEventListener('pointerdown', onDown)
    return () => window.removeEventListener('pointerdown', onDown)
  }, [open])

  useEffect(() => {
    if (!open || rows) return
    setError(null)
    void (async () => {
      try {
        // ponytail: membership = scan every own list; fine for a handful of lists
        const lists = (await api().listFavorites()).filter((l) => !l.collected)
        const members = await Promise.all(lists.map((l) => api().loadFavoriteQuestions(l.slug)))
        setRows(lists.map((l, i) => ({ ...l, has: members[i].some((q) => q.slug === slug), busy: false })))
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to load lists')
      }
    })()
  }, [open, rows, slug])

  const toggle = async (row: Row) => {
    const patch = (p: Partial<Row>) =>
      setRows((rs) => rs?.map((r) => (r.slug === row.slug ? { ...r, ...p } : r)) ?? null)
    patch({ busy: true })
    try {
      await api().setFavorite(row.slug, slug, !row.has)
      patch({ busy: false, has: !row.has })
    } catch (e) {
      patch({ busy: false })
      setError(e instanceof Error ? e.message : 'Failed to update list')
    }
  }

  const saved = rows?.some((r) => r.has)

  return (
    <div className="save-list" ref={ref}>
      <button
        type="button"
        className={`btn btn-ghost btn-sm save-list-btn${saved ? ' is-saved' : ''}`}
        onClick={() => setOpen((o) => !o)}
        title="Save to list"
        aria-expanded={open}
      >
        {saved ? '★' : '☆'}
      </button>
      {open && (
        <div className="save-list-menu" role="menu">
          <span className="save-list-title">Save to list</span>
          {error && <p className="sidebar-error">{error}</p>}
          {!rows && !error && <p className="muted">Loading…</p>}
          {rows?.length === 0 && <p className="muted">No lists yet. Create one on leetcode.com.</p>}
          {rows?.map((r) => (
            <label key={r.slug} className="save-list-item">
              <input type="checkbox" checked={r.has} disabled={r.busy} onChange={() => void toggle(r)} />
              <span>{r.name}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  )
}

import { useEffect, useMemo, useRef, useState } from 'react'
import type {
  CatalogStatus,
  DailyChallenge,
  Profile,
  ProblemSummary,
  StudyPlanDetail
} from '../../../preload/index.d'
import { api } from '../lib/api'
import { formatRelative, latestDraftTouch, loadRecent, type RecentEntry } from '../lib/recent'
import {
  lastPlanSlug,
  nextUnsolved,
  planNavList,
  planQuestions,
  solvedCount,
  type NavList
} from '../lib/study'
import { DiffStats, Heatmap, diffTone, useKeys } from './Term'

interface Props {
  profile: Profile
  onOpenProblem: (slug: string, list?: NavList) => void
  onOpenStudy: () => void
  onOpenProfile: () => void
  onBrowse: () => void
  onRandom: () => void
}

const LANG_LABELS: Record<string, string> = {
  python3: 'python',
  javascript: 'javascript',
  typescript: 'typescript',
  java: 'java',
  cpp: 'c++',
  golang: 'go',
  rust: 'rust'
}

/** Short stable pseudo commit hash for the "git log" list. */
function shortHash(s: string): string {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return (h >>> 0).toString(16).padStart(8, '0').slice(0, 7)
}

interface NextItem {
  key: string
  tag: string
  tone: string
  title: string
  meta: string
  onOpen: () => void
}

export function HomeScreen({ profile, onOpenProblem, onOpenStudy, onOpenProfile, onBrowse, onRandom }: Props) {
  const [catalog, setCatalog] = useState<CatalogStatus | null>(null)
  const [summaries, setSummaries] = useState<Map<string, ProblemSummary>>(new Map())
  const [recent, setRecent] = useState<RecentEntry[]>([])
  const [search, setSearch] = useState('')
  const [touch] = useState(latestDraftTouch)
  const [daily, setDaily] = useState<DailyChallenge | null>(null)
  const [planSlug] = useState(lastPlanSlug)
  const [plan, setPlan] = useState<StudyPlanDetail | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setRecent(loadRecent())
    void api().catalogStatus().then(setCatalog).catch(() => {})
    void api()
      .listProblems({ limit: 5000 })
      .then((res) => {
        const map = new Map<string, ProblemSummary>()
        for (const q of res.questions) map.set(q.slug, q)
        setSummaries(map)
      })
      .catch(() => {})
    void api().loadDaily().then(setDaily).catch(() => {})
  }, [])

  useEffect(() => {
    if (!planSlug) return
    void api().loadStudyPlan(planSlug).then(setPlan).catch(() => {})
  }, [planSlug])

  const keys = useMemo(
    () => ({
      '/': () => searchRef.current?.focus(),
      b: onBrowse,
      r: onRandom,
      s: onOpenStudy,
      p: onOpenProfile
    }),
    [onBrowse, onRandom, onOpenStudy, onOpenProfile]
  )
  useKeys(keys)

  const total = catalog?.total ?? summaries.size
  const query = search.trim().toLowerCase()
  const filtered = query
    ? [...summaries.values()].filter((q) => q.title.toLowerCase().includes(query)).slice(0, 6)
    : []

  const next: NextItem[] = []
  const continueProblem = touch ? summaries.get(touch.slug) : undefined
  if (touch && continueProblem) {
    next.push({
      key: 'resume',
      tag: 'resume',
      tone: 'term-accent',
      title: continueProblem.title,
      meta: `${continueProblem.difficulty.toLowerCase()} · ${LANG_LABELS[touch.lang] ?? touch.lang} · ${formatRelative(touch.at)} ago`,
      onOpen: () => onOpenProblem(continueProblem.slug)
    })
  }
  if (daily) {
    next.push({
      key: 'daily',
      tag: 'daily',
      tone: diffTone(daily.difficulty),
      title: `${daily.frontendId}. ${daily.title}`,
      meta: [
        daily.difficulty.toLowerCase(),
        daily.acRate != null ? `${daily.acRate.toFixed(1)}% ac` : null,
        daily.solved ? 'solved today ✓' : null,
        daily.streak ? `streak ${daily.streak}d` : null
      ]
        .filter(Boolean)
        .join(' · '),
      onOpen: () => onOpenProblem(daily.slug)
    })
  }
  if (plan) {
    const all = planQuestions(plan)
    const nextQ = nextUnsolved(all, profile.isPremium)
    next.push({
      key: 'plan',
      tag: 'plan',
      tone: 't-info',
      title: nextQ ? nextQ.title : `${plan.name} completed ✓`,
      meta: `${plan.name} · ${solvedCount(all)}/${all.length}`,
      onOpen: nextQ ? () => onOpenProblem(nextQ.slug, planNavList(plan)) : onOpenStudy
    })
  } else if (!planSlug) {
    next.push({
      key: 'plan',
      tag: 'plan',
      tone: 't-info',
      title: 'Pick a study plan',
      meta: 'LeetCode 75, Top Interview 150…',
      onOpen: onOpenStudy
    })
  }

  const syncLabel = catalog?.syncedAt
    ? `synced ${formatRelative(new Date(catalog.syncedAt).getTime())} ago`
    : null

  return (
    <div className="term-page">
      <div className="term-wrap">
        <div className="term-head">
          <span className="term-prompt">
            ~/algo-client <span className="term-caret">❯</span> whoami
          </span>
          <h1 className="term-h1">
            {profile.username}
            <span className="term-h1-sub">
              · {profile.solved.toLocaleString('en-US')} solved
              {daily?.streak ? ` · streak ${daily.streak}d` : ''}
            </span>
          </h1>
        </div>

        <div className="term-search">
          <label className="term-search-box">
            <span className="term-caret" aria-hidden="true">❯</span>
            <input
              ref={searchRef}
              type="search"
              placeholder="find problem…"
              aria-label="Search problems"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && filtered[0]) onOpenProblem(filtered[0].slug)
                if (e.key === 'Escape') {
                  setSearch('')
                  e.currentTarget.blur()
                }
              }}
            />
            <span className="term-search-hint">/ to focus</span>
          </label>
          {filtered.length > 0 && (
            <ul className="term-search-results">
              {filtered.map((q) => (
                <li key={q.slug}>
                  <button type="button" className="term-row" onClick={() => onOpenProblem(q.slug)}>
                    <span className="term-row-title">{q.title}</span>
                    <span className={diffTone(q.difficulty)}>{q.difficulty.toLowerCase()}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <section className="term-cols">
          <div className="term-section">
            <span className="term-label"># next up</span>
            {next.length === 0 ? (
              <p className="term-empty">loading…</p>
            ) : (
              <ul className="term-list">
                {next.map((n) => (
                  <li key={n.key}>
                    <button type="button" className="term-row" onClick={n.onOpen}>
                      <span className={`term-row-tag ${n.tone}`}>{n.tag}</span>
                      <span className="term-row-main">
                        <span className="term-strong">{n.title}</span>
                        <span className="term-row-meta">{n.meta}</span>
                      </span>
                      <span className="term-row-arrow" aria-hidden="true">→</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="term-section">
            <span className="term-label"># stats</span>
            <DiffStats
              easy={profile.solvedEasy}
              medium={profile.solvedMedium}
              hard={profile.solvedHard}
              total={total || undefined}
            />
            <Heatmap calendar={profile.submissionCalendar} weeks={30} />
          </div>
        </section>

        <section className="term-section">
          <span className="term-label"># git log --solved</span>
          {recent.length === 0 ? (
            <p className="term-empty">nothing yet. solve something and it shows up here.</p>
          ) : (
            <ul className="term-list">
              {recent.slice(0, 6).map((e) => (
                <li key={`${e.slug}-${e.at}`}>
                  <button type="button" className="term-row" onClick={() => onOpenProblem(e.slug)}>
                    <span className="term-accent">{shortHash(`${e.slug}${e.at}`)}</span>
                    <span className={diffTone(e.difficulty)} style={{ width: 64, flexShrink: 0 }}>
                      {e.difficulty.toLowerCase()}
                    </span>
                    <span className="term-row-title">{e.title}</span>
                    <span className="term-muted">{formatRelative(e.at)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="term-keys">
          <button type="button" className="term-key" onClick={onBrowse}>
            <span className="term-accent">[b]</span> browse
          </button>
          <button type="button" className="term-key" onClick={onRandom}>
            <span className="term-accent">[r]</span> random
          </button>
          <button type="button" className="term-key" onClick={onOpenStudy}>
            <span className="term-accent">[s]</span> study plans
          </button>
          <button type="button" className="term-key" onClick={onOpenProfile}>
            <span className="term-accent">[p]</span> profile
          </button>
          {syncLabel && <span className="term-keys-end">{syncLabel}</span>}
        </div>
      </div>
    </div>
  )
}

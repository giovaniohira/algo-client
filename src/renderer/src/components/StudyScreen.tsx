import { useEffect, useState } from 'react'
import type {
  FavoriteList,
  PlanQuestion,
  StudyPlanCatalog,
  StudyPlanDetail
} from '../../../preload/index.d'
import { api } from '../lib/api'
import {
  lastPlanSlug,
  nextUnsolved,
  planNavList,
  planQuestions,
  rememberPlan,
  solvedCount,
  type NavList
} from '../lib/study'
import { AsciiBar, diffTone } from './Term'

interface Props {
  isPremium: boolean
  onOpenProblem: (slug: string, list: NavList) => void
}

type Tab = 'plans' | 'lists'

const STATUS_MARK: Record<PlanQuestion['status'], { mark: string; tone: string; label: string }> = {
  solved: { mark: '[x]', tone: 't-easy', label: 'Solved' },
  attempted: { mark: '[~]', tone: 't-medium', label: 'Attempted' },
  past: { mark: '[x]', tone: 'term-muted', label: 'Solved before this plan run' },
  todo: { mark: '[ ]', tone: 'term-muted', label: 'Not solved' }
}

function errorText(e: unknown, fallback: string): string {
  return e instanceof Error ? e.message : fallback
}

function Progress({ done, total }: { done: number; total: number }) {
  return (
    <span aria-label={`${done} of ${total} solved`}>
      <AsciiBar value={done} max={total} tone="term-accent" />
      <span className="term-muted">{`  ${done}/${total}`}</span>
    </span>
  )
}

function QuestionRow({
  q,
  isPremium,
  onOpen
}: {
  q: PlanQuestion
  isPremium: boolean
  onOpen: (slug: string) => void
}) {
  const locked = q.paidOnly && !isPremium
  const s = STATUS_MARK[q.status]
  return (
    <li>
      <button
        type="button"
        className="term-row"
        disabled={locked}
        onClick={() => onOpen(q.slug)}
        title={locked ? 'Premium problem' : undefined}
      >
        <span className={s.tone} title={s.label} aria-label={s.label}>
          {s.mark}
        </span>
        <span className="term-row-title">
          {q.frontendId}. {q.title}
        </span>
        {locked && <span className="term-tag term-tag-accent">premium</span>}
        <span className={diffTone(q.difficulty)} style={{ width: 64, textAlign: 'right' }}>
          {q.difficulty.toLowerCase()}
        </span>
      </button>
    </li>
  )
}

function PlanView({
  plan,
  isPremium,
  onBack,
  onOpenProblem
}: {
  plan: StudyPlanDetail
  isPremium: boolean
  onBack: () => void
  onOpenProblem: Props['onOpenProblem']
}) {
  const all = planQuestions(plan)
  const done = solvedCount(all)
  const next = nextUnsolved(all, isPremium)
  const open = (slug: string) => onOpenProblem(slug, planNavList(plan))

  return (
    <>
      <button type="button" className="term-back" onClick={onBack}>
        ← cd ..
      </button>

      <section className="term-section" style={{ gap: 10 }}>
        <h2 className="term-h2">{plan.name}</h2>
        {plan.highlight && <span className="term-muted">{plan.highlight}</span>}
        <Progress done={done} total={all.length} />
        {next ? (
          <button type="button" className="term-cta" onClick={() => open(next.slug)}>
            ❯ {done === 0 ? 'start' : 'continue'}: {next.title}
          </button>
        ) : (
          <span className="t-easy">✓ plan completed</span>
        )}
      </section>

      {plan.groups.map((g) => (
        <section key={g.slug} className="term-section">
          <span className="term-label">
            <span># {g.name.toLowerCase()}</span>
            <span>
              {solvedCount(g.questions)}/{g.questions.length}
            </span>
          </span>
          <ul className="term-list">
            {g.questions.map((q) => (
              <QuestionRow key={q.slug} q={q} isPremium={isPremium} onOpen={open} />
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}

function PlansTab({ isPremium, onOpenProblem }: Props) {
  const [planSlug, setPlanSlug] = useState<string | null>(lastPlanSlug)
  const [catalogs, setCatalogs] = useState<StudyPlanCatalog[] | null>(null)
  const [plan, setPlan] = useState<StudyPlanDetail | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setError(null)
    if (planSlug) {
      setPlan(null)
      void api()
        .loadStudyPlan(planSlug)
        .then(setPlan)
        .catch((e) => setError(errorText(e, 'Failed to load study plan')))
    } else if (!catalogs) {
      void api()
        .listStudyPlans()
        .then(setCatalogs)
        .catch((e) => setError(errorText(e, 'Failed to load study plans')))
    }
  }, [planSlug, catalogs])

  const openPlan = (slug: string) => {
    rememberPlan(slug)
    setPlanSlug(slug)
  }

  if (error) return <p className="term-error">error: {error}</p>

  if (planSlug) {
    if (!plan) return <p className="term-empty">loading plan…</p>
    return (
      <PlanView plan={plan} isPremium={isPremium} onBack={() => setPlanSlug(null)} onOpenProblem={onOpenProblem} />
    )
  }

  if (!catalogs) return <p className="term-empty">loading study plans…</p>

  return (
    <>
      {catalogs.map((c) => (
        <section key={c.slug} className="term-section">
          <span className="term-label"># {c.name.toLowerCase()}</span>
          <ul className="term-list">
            {c.plans.map((p) => {
              const locked = p.premiumOnly && !isPremium
              return (
                <li key={p.slug}>
                  <button type="button" className="term-row" disabled={locked} onClick={() => openPlan(p.slug)}>
                    <span className="term-row-main">
                      <span className="term-strong">{p.name}</span>
                      {p.highlight && <span className="term-row-meta">{p.highlight}</span>}
                    </span>
                    {p.premiumOnly && <span className="term-tag term-tag-accent">premium</span>}
                    <span className="term-muted">{p.questionNum} problems</span>
                    <span className="term-row-arrow" aria-hidden="true">→</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </>
  )
}

function ListsTab({ isPremium, onOpenProblem }: Props) {
  const [lists, setLists] = useState<FavoriteList[] | null>(null)
  const [selected, setSelected] = useState<FavoriteList | null>(null)
  const [questions, setQuestions] = useState<PlanQuestion[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void api()
      .listFavorites()
      .then(setLists)
      .catch((e) => setError(errorText(e, 'Failed to load lists')))
  }, [])

  useEffect(() => {
    if (!selected) return
    setQuestions(null)
    void api()
      .loadFavoriteQuestions(selected.slug)
      .then(setQuestions)
      .catch((e) => setError(errorText(e, 'Failed to load list')))
  }, [selected])

  if (error) return <p className="term-error">error: {error}</p>
  if (!lists) return <p className="term-empty">loading lists…</p>

  if (selected) {
    const open = (slug: string) =>
      onOpenProblem(slug, { label: selected.name, slugs: (questions ?? []).map((q) => q.slug) })
    return (
      <>
        <button type="button" className="term-back" onClick={() => setSelected(null)}>
          ← cd ..
        </button>
        <section className="term-section">
          <h2 className="term-h2">{selected.name}</h2>
          {questions && questions.length > 0 && <Progress done={solvedCount(questions)} total={questions.length} />}
        </section>
        <section className="term-section">
          {!questions ? (
            <p className="term-empty">loading…</p>
          ) : questions.length === 0 ? (
            <p className="term-empty">this list is empty.</p>
          ) : (
            <ul className="term-list">
              {questions.map((q) => (
                <QuestionRow key={q.slug} q={q} isPremium={isPremium} onOpen={open} />
              ))}
            </ul>
          )}
        </section>
      </>
    )
  }

  if (lists.length === 0) {
    return (
      <p className="term-empty">
        no lists yet. create one on leetcode.com, then save problems to it with the ☆ button on any problem.
      </p>
    )
  }

  return (
    <section className="term-section">
      <span className="term-label"># my lists</span>
      <ul className="term-list">
        {lists.map((l) => (
          <li key={l.slug}>
            <button type="button" className="term-row" onClick={() => setSelected(l)}>
              <span className="term-row-title">{l.name}</span>
              {l.collected && <span className="term-tag">saved</span>}
              {!l.isPublic && !l.collected && <span className="term-tag">private</span>}
              <span className="term-muted">{l.questionCount} problems</span>
              <span className="term-row-arrow" aria-hidden="true">→</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function StudyScreen(props: Props) {
  const [tab, setTab] = useState<Tab>('plans')
  return (
    <div className="term-page">
      <div className="term-wrap">
        <div className="term-head">
          <span className="term-prompt">
            ~/algo-client <span className="term-caret">❯</span> study {tab === 'lists' ? '--lists' : ''}
          </span>
          <h1 className="term-h1">Study</h1>
        </div>
        <div className="term-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'plans'}
            className={`term-tab${tab === 'plans' ? ' is-active' : ''}`}
            onClick={() => setTab('plans')}
          >
            plans
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'lists'}
            className={`term-tab${tab === 'lists' ? ' is-active' : ''}`}
            onClick={() => setTab('lists')}
          >
            my lists
          </button>
        </div>
        {tab === 'plans' ? <PlansTab {...props} /> : <ListsTab {...props} />}
      </div>
    </div>
  )
}

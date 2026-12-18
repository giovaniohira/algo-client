import type { PlanQuestion, StudyPlanDetail } from '../../../preload/index.d'

/** A problem sequence that prev/next walks instead of the whole catalog. */
export interface NavList {
  label: string
  slugs: string[]
}

const LAST_PLAN_KEY = 'algo-study:last-plan'
const NAV_LIST_KEY = 'algo-study:nav-list'

export function lastPlanSlug(): string | null {
  return localStorage.getItem(LAST_PLAN_KEY)
}

export function rememberPlan(slug: string): void {
  localStorage.setItem(LAST_PLAN_KEY, slug)
}

export function loadNavList(): NavList | null {
  try {
    const raw = localStorage.getItem(NAV_LIST_KEY)
    return raw ? (JSON.parse(raw) as NavList) : null
  } catch {
    return null
  }
}

export function saveNavList(list: NavList | null): void {
  if (list) localStorage.setItem(NAV_LIST_KEY, JSON.stringify(list))
  else localStorage.removeItem(NAV_LIST_KEY)
}

export function planQuestions(plan: StudyPlanDetail): PlanQuestion[] {
  return plan.groups.flatMap((g) => g.questions)
}

export function planNavList(plan: StudyPlanDetail): NavList {
  return { label: plan.name, slugs: planQuestions(plan).map((q) => q.slug) }
}

/** First problem not yet solved, skipping premium ones the user can't open. */
export function nextUnsolved(questions: PlanQuestion[], isPremium: boolean): PlanQuestion | null {
  return questions.find((q) => q.status !== 'solved' && (isPremium || !q.paidOnly)) ?? null
}

export function solvedCount(questions: PlanQuestion[]): number {
  return questions.filter((q) => q.status === 'solved').length
}

export interface ProblemDetail {
  slug: string
  title: string
  difficulty: string
  content: string
  questionId: string
  questionFrontendId: string
  acRate: number | null
  sampleTestCase: string
  exampleTestcases: string
  codeSnippets: Array<{ lang: string; langSlug: string; code: string }>
  topicTags: string[]
  hints: string[]
  similarQuestions: SimilarQuestion[]
  /** LeetCode's per-problem note for the signed-in user */
  note: string
}

export interface SimilarQuestion {
  slug: string
  title: string
  difficulty: string
}

export type QuestionStatus = 'solved' | 'attempted' | 'past' | 'todo'

export interface PlanQuestion {
  slug: string
  title: string
  frontendId: string
  difficulty: string
  paidOnly: boolean
  status: QuestionStatus
}

export interface StudyPlanSummary {
  slug: string
  name: string
  highlight: string
  questionNum: number
  premiumOnly: boolean
}

export interface StudyPlanCatalog {
  slug: string
  name: string
  plans: StudyPlanSummary[]
}

export interface StudyPlanDetail {
  slug: string
  name: string
  highlight: string
  description: string
  premiumOnly: boolean
  groups: Array<{ slug: string; name: string; questions: PlanQuestion[] }>
}

export interface DailyChallenge {
  date: string
  slug: string
  title: string
  frontendId: string
  difficulty: string
  acRate: number | null
  tags: string[]
  solved: boolean
  streak: number | null
}

export interface FavoriteList {
  slug: string
  name: string
  questionCount: number
  isPublic: boolean
  /** saved from someone else (read-only) */
  collected: boolean
}

export interface Editorial {
  available: boolean
  paidOnly: boolean
  html: string
}

export interface SubmissionSummary {
  id: number
  statusDisplay: string
  lang: string
  runtime: string
  memory: string
  timestamp: number
}

export interface SubmissionDetail {
  id: number
  code: string
  lang: string
  runtimeDisplay: string
  memoryDisplay: string
  runtimePercentile: number | null
  memoryPercentile: number | null
  timestamp: number
}

export interface SolutionArticle {
  id: number
  title: string
  content: string
  viewCount: number
  tags: string[]
  author: string
  voteCount: number
}

export interface JudgeResult {
  state: string
  statusMsg: string
  runSuccess: boolean
  totalCorrect?: number
  totalTestcases?: number
  runtimeMs?: number
  statusRuntime?: string
  memoryKb?: number
  statusMemory?: string
  compareResult?: string
  codeAnswer?: string[]
  /** Run only: judge's expected answer per case. */
  expectedAnswer?: string[]
  /** Run only: stdout per case. */
  stdOutputList?: string[]
  codeOutput?: string[]
  stdOutput?: string
  lastTestcase?: string
  expectedOutput?: string
  runtimeError?: string
  fullRuntimeError?: string
  compileError?: string
  fullCompileError?: string
  submissionId?: string
  runtimePercentile?: number
  memoryPercentile?: number
}

export interface LeetCodeBadge {
  id: string
  displayName: string
  icon: string
  creationDate?: string
}

export interface Profile {
  username: string
  ranking: number
  solved: number
  solvedEasy: number
  solvedMedium: number
  solvedHard: number
  avatarUrl: string
  isPremium: boolean
  submissionCalendar: string
  badges: LeetCodeBadge[]
  activeBadge: LeetCodeBadge | null
}

export interface ProblemSummary {
  id: string
  slug: string
  title: string
  difficulty: string
  status: string | null
  acRate: number | null
  tags: Array<{ name: string; slug: string }>
}

export interface ProblemListResult {
  total: number
  hasMore: boolean
  questions: ProblemSummary[]
}

export interface CatalogStatus {
  exists: boolean
  syncedAt: string | null
  total: number
  stale: boolean
  syncing: boolean
}

export interface CatalogSyncProgress {
  phase: 'listing'
  done: number
  total: number
}

export interface AlgoClientApi {
  authStatus: () => Promise<
    | { authenticated: true; profile: Profile }
    | { authenticated: false; error?: string }
  >
  authLogin: () => Promise<Profile>
  authLogout: () => Promise<{ ok: boolean }>
  loadProblem: (slug: string) => Promise<{ problem: ProblemDetail }>
  listSubmissions: (slug: string, limit?: number) => Promise<SubmissionSummary[]>
  loadSubmissionDetail: (id: number) => Promise<SubmissionDetail>
  listSolutions: (slug: string, skip?: number, first?: number) => Promise<SolutionArticle[]>
  listProblems: (opts?: {
    search?: string
    offset?: number
    limit?: number
  }) => Promise<ProblemListResult>
  syncProblemStatuses: () => Promise<Record<string, string | null>>
  tagOptions: () => Promise<Array<{ name: string; slug: string }>>
  catalogStatus: () => Promise<CatalogStatus>
  syncCatalog: () => Promise<{ total: number; syncedAt: string }>
  catalogSlugs: () => Promise<string[]>
  onCatalogSyncProgress: (callback: (progress: CatalogSyncProgress) => void) => () => void
  onCatalogSyncDone: (callback: () => void) => () => void
  runCode: (
    slug: string,
    questionId: number,
    lang: string,
    code: string,
    dataInput: string
  ) => Promise<JudgeResult>
  submitCode: (
    slug: string,
    questionId: number,
    lang: string,
    code: string
  ) => Promise<{ result: JudgeResult; outcome: string }>
  listStudyPlans: () => Promise<StudyPlanCatalog[]>
  loadStudyPlan: (slug: string) => Promise<StudyPlanDetail>
  loadDaily: () => Promise<DailyChallenge>
  listFavorites: () => Promise<FavoriteList[]>
  loadFavoriteQuestions: (slug: string) => Promise<PlanQuestion[]>
  setFavorite: (listSlug: string, questionSlug: string, add: boolean) => Promise<void>
  loadEditorial: (slug: string) => Promise<Editorial>
  saveNote: (slug: string, content: string) => Promise<void>
  windowMinimize: () => Promise<void>
  windowToggleMaximize: () => Promise<boolean>
  windowClose: () => Promise<void>
  windowIsMaximized: () => Promise<boolean>
  zoomGet: () => Promise<number>
  zoomIn: () => Promise<number>
  zoomOut: () => Promise<number>
  zoomReset: () => Promise<number>
  onZoomChanged: (callback: (factor: number) => void) => () => void
  onWindowMaximized: (callback: (maximized: boolean) => void) => () => void
}

declare global {
  interface Window {
    algoClient: AlgoClientApi
  }
}

export {}

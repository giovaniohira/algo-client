import { LeetCode, Credential } from 'leetcode-query'
import type { AccountSession } from '../auth'
import { formatEditorialContent, formatSolutionContent, playgroundIds } from './solution-content'
import type {
  DailyChallenge,
  Editorial,
  FavoriteList,
  JudgeResult,
  PlanQuestion,
  ProblemDetail,
  QuestionStatus,
  SimilarQuestion,
  SolutionArticle,
  StudyPlanCatalog,
  StudyPlanDetail,
  SubmissionDetail,
  SubmissionSummary
} from '../../preload/index.d'

const BASE = 'https://leetcode.com'
const MIN_SUBMIT_INTERVAL_MS = 2000
const STATUS_PAGE_SIZE = 100
const STATUS_FETCH_CONCURRENCY = 6

let lastSubmitAt = 0

function strField(data: Record<string, unknown>, key: string): string | undefined {
  const v = data[key]
  return v != null && String(v).trim() !== '' ? String(v) : undefined
}

function parseRuntimeMs(raw: unknown): number | undefined {
  if (raw == null) return undefined
  const n = parseInt(String(raw), 10)
  return Number.isFinite(n) ? n : undefined
}

/** Per-case arrays from a run check. LeetCode pads them with a trailing empty entry, so cut to the case count. */
function perCase(raw: unknown, total: number | undefined): string[] | undefined {
  return Array.isArray(raw) ? (raw as string[]).slice(0, total) : undefined
}

export function mapCheckResult(data: Record<string, unknown>): JudgeResult {
  const codeOutput = Array.isArray(data.code_output) ? (data.code_output as string[]) : undefined
  const total = data.total_testcases != null ? Number(data.total_testcases) : undefined
  return {
    state: String(data.state),
    statusMsg: String(data.status_msg ?? ''),
    runSuccess: Boolean(data.run_success),
    totalCorrect: data.total_correct != null ? Number(data.total_correct) : undefined,
    totalTestcases: total,
    runtimeMs: parseRuntimeMs(data.status_runtime),
    statusRuntime: strField(data, 'status_runtime'),
    memoryKb: data.memory != null ? Number(data.memory) : undefined,
    statusMemory: strField(data, 'status_memory'),
    compareResult: strField(data, 'compare_result'),
    codeAnswer: perCase(data.code_answer, total),
    expectedAnswer: perCase(data.expected_code_answer, total),
    stdOutputList: perCase(data.std_output_list, total),
    codeOutput,
    stdOutput: strField(data, 'std_output') ?? codeOutput?.join('\n'),
    lastTestcase: strField(data, 'last_testcase'),
    expectedOutput: strField(data, 'expected_output'),
    runtimeError: strField(data, 'runtime_error'),
    fullRuntimeError: strField(data, 'full_runtime_error'),
    compileError: strField(data, 'compile_error'),
    fullCompileError: strField(data, 'full_compile_error'),
    submissionId: data.submission_id != null ? String(data.submission_id) : undefined,
    runtimePercentile: numField(data, 'runtime_percentile'),
    memoryPercentile: numField(data, 'memory_percentile')
  }
}

function numField(data: Record<string, unknown>, key: string): number | undefined {
  const n = data[key] == null ? NaN : Number(data[key])
  return Number.isFinite(n) ? n : undefined
}

/** Study plan / favorite list statuses: TO_DO, SOLVED, PAST_SOLVED, ATTEMPTED… */
/** Status override from studyPlanV2ProgressDetail (current plan run), keyed by slug. */
export function runStatusLookup(groups: Array<{ questions?: Array<Record<string, any>> }> | undefined) {
  const runStatus = new Map<string, unknown>()
  for (const g of groups ?? []) for (const q of g.questions ?? []) runStatus.set(q.titleSlug, q.status)
  return (q: Record<string, any>) => (runStatus.has(q.titleSlug) ? { ...q, status: runStatus.get(q.titleSlug) } : q)
}

export function questionStatus(raw: unknown): QuestionStatus {
  const s = String(raw ?? '').toUpperCase()
  if (s.startsWith('PAST')) return 'past' // solved before (re)joining the plan
  if (s.includes('SOLVED') || s === 'FINISH' || s === 'AC') return 'solved'
  if (s.includes('ATTEMPT') || s === 'TRIED' || s === 'NOTAC') return 'attempted'
  return 'todo'
}

function titleCaseDifficulty(d: unknown): string {
  const s = String(d ?? '').toLowerCase()
  return s ? s[0].toUpperCase() + s.slice(1) : ''
}

const QUESTION_FIELDS = 'titleSlug title questionFrontendId difficulty paidOnly status'

function mapQuestion(q: Record<string, unknown>): PlanQuestion {
  return {
    slug: String(q.titleSlug),
    title: String(q.title ?? q.titleSlug),
    frontendId: String(q.questionFrontendId ?? ''),
    difficulty: titleCaseDifficulty(q.difficulty),
    paidOnly: Boolean(q.paidOnly),
    status: questionStatus(q.status)
  }
}

function parseSimilar(raw: string | null | undefined): SimilarQuestion[] {
  try {
    const rows = JSON.parse(raw || '[]') as Array<{ titleSlug: string; title: string; difficulty: string }>
    return rows.map((r) => ({ slug: r.titleSlug, title: r.title, difficulty: r.difficulty }))
  } catch {
    return []
  }
}

let planCatalogCache: StudyPlanCatalog[] | null = null

function headers(sess: AccountSession, slug?: string): Record<string, string> {
  const h: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    Cookie: `LEETCODE_SESSION=${sess.leetcodeSession}; csrftoken=${sess.csrfToken}`,
    'x-csrftoken': sess.csrfToken,
    'User-Agent':
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
  }
  if (slug) {
    h.Referer = `${BASE}/problems/${slug}/`
  }
  return h
}

async function throttleSubmit(): Promise<void> {
  const elapsed = Date.now() - lastSubmitAt
  if (elapsed < MIN_SUBMIT_INTERVAL_MS) {
    await new Promise((r) => setTimeout(r, MIN_SUBMIT_INTERVAL_MS - elapsed))
  }
  lastSubmitAt = Date.now()
}

async function pollCheck(
  sess: AccountSession,
  checkId: string | number,
  slug: string,
  timeoutMs = 120_000,
  intervalMs = 1500
): Promise<JudgeResult> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const res = await fetch(`${BASE}/submissions/detail/${checkId}/check/`, {
      headers: headers(sess, slug)
    })
    if (!res.ok) throw new Error(`Check failed: HTTP ${res.status}`)
    const data = (await res.json()) as Record<string, unknown>
    if (data.state === 'SUCCESS') {
      return mapCheckResult(data)
    }
    await new Promise((r) => setTimeout(r, intervalMs))
  }
  throw new Error('Timed out waiting for judge')
}

async function mapPool<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length)
  let next = 0
  const worker = async () => {
    while (true) {
      const i = next++
      if (i >= items.length) break
      results[i] = await fn(items[i])
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker))
  return results
}

export class PlatformAdapter {
  private credential: Credential
  private client: LeetCode

  constructor(private sess: AccountSession) {
    this.credential = new Credential({
      session: sess.leetcodeSession,
      csrf: sess.csrfToken
    })
    this.client = new LeetCode(this.credential)
  }

  updateSession(sess: AccountSession): void {
    this.sess = sess
    this.credential = new Credential({
      session: sess.leetcodeSession,
      csrf: sess.csrfToken
    })
    this.client = new LeetCode(this.credential)
  }

  async getProfile(): Promise<{
    username: string
    ranking: number
    solved: number
    solvedEasy: number
    solvedMedium: number
    solvedHard: number
    avatarUrl: string
    isPremium: boolean
    submissionCalendar: string
    badges: Array<{ id: string; displayName: string; icon: string; creationDate?: string }>
    activeBadge: { id: string; displayName: string; icon: string; creationDate?: string } | null
  }> {
    const userStatus = await this.client.whoami()
    if (!userStatus?.isSignedIn) throw new Error('Session expired')

    const username = userStatus.username ?? 'unknown'
    const profile = await this.client.user(username)
    const matched = profile.matchedUser as {
      submitStats?: { acSubmissionNum?: Array<{ difficulty: string; count: number }> }
      submissionCalendar?: string
      badges?: Array<{ id: string; displayName: string; icon: string; creationDate?: string }>
      activeBadge?: { id: string; displayName: string; icon: string; creationDate?: string } | null
      profile?: { ranking?: number; userAvatar?: string }
    } | null
    const byDifficulty = (d: string) =>
      matched?.submitStats?.acSubmissionNum?.find((s) => s.difficulty === d)?.count ?? 0

    const normalizeBadge = (
      b: { id?: string; displayName?: string; icon?: string; creationDate?: string } | null | undefined
    ) => {
      if (!b?.id || !b.displayName) return null
      return {
        id: b.id,
        displayName: b.displayName,
        icon: b.icon ?? '',
        creationDate: b.creationDate
      }
    }

    const badges = (matched?.badges ?? []).map(normalizeBadge).filter((b): b is NonNullable<typeof b> => b != null)

    return {
      username,
      ranking: matched?.profile?.ranking ?? 0,
      solved: byDifficulty('All'),
      solvedEasy: byDifficulty('Easy'),
      solvedMedium: byDifficulty('Medium'),
      solvedHard: byDifficulty('Hard'),
      avatarUrl: matched?.profile?.userAvatar ?? '',
      isPremium: Boolean(userStatus.isPremium),
      submissionCalendar: matched?.submissionCalendar ?? '{}',
      badges,
      activeBadge: normalizeBadge(matched?.activeBadge)
    }
  }

  async syncStatuses(): Promise<Record<string, string | null>> {
    const pageSize = STATUS_PAGE_SIZE
    const first = await this.client.problems({ offset: 0, limit: pageSize })
    const total = first.total ?? first.questions.length
    const statuses: Record<string, string | null> = {}

    for (const q of first.questions) {
      statuses[q.titleSlug] = q.status ?? null
    }

    const pageCount = Math.ceil(total / pageSize)
    if (pageCount > 1) {
      const offsets = Array.from({ length: pageCount - 1 }, (_, i) => (i + 1) * pageSize)
      const pages = await mapPool(offsets, STATUS_FETCH_CONCURRENCY, (offset) =>
        this.client.problems({ offset, limit: pageSize })
      )
      for (const page of pages) {
        for (const q of page.questions) {
          statuses[q.titleSlug] = q.status ?? null
        }
      }
    }

    return statuses
  }

  async getProblem(slug: string): Promise<ProblemDetail> {
    const q = await this.client.problem(slug)
    let acRate: number | null = null
    try {
      const stats = JSON.parse(q.stats) as { acRate?: string }
      if (stats.acRate) acRate = parseFloat(stats.acRate)
    } catch {
      /* ponytail: acRate optional when stats are malformed */
    }

    return {
      slug: q.titleSlug,
      title: q.title,
      difficulty: q.difficulty,
      content: q.content,
      questionId: q.questionId,
      questionFrontendId: q.questionFrontendId,
      acRate,
      sampleTestCase: q.sampleTestCase ?? q.exampleTestcases ?? '',
      exampleTestcases: q.exampleTestcases ?? q.sampleTestCase ?? '',
      codeSnippets: q.codeSnippets,
      topicTags: q.topicTags.map((t) => t.name),
      hints: q.hints ?? [],
      similarQuestions: parseSimilar(q.similarQuestions),
      // LeetCode stores notes as "[1071. Title](/problems/slug/) text" and re-adds the link on save
      note: (q.note ?? '').replace(/^\[[^\]]*\]\(\/problems\/[^)]*\)\s?/, '')
    }
  }

  async getSubmissions(slug: string, limit = 50): Promise<SubmissionSummary[]> {
    const { data } = await this.client.graphql({
      operationName: 'questionSubmissionList',
      variables: { questionSlug: slug, offset: 0, limit },
      query: `query questionSubmissionList($questionSlug: String!, $offset: Int!, $limit: Int!) {
        questionSubmissionList(questionSlug: $questionSlug, offset: $offset, limit: $limit) {
          submissions {
            id
            statusDisplay
            langName
            runtime
            memory
            timestamp
          }
        }
      }`
    })
    const rows = data?.questionSubmissionList?.submissions ?? []
    return rows.map((s: Record<string, unknown>) => {
      const ts = Number(s.timestamp)
      return {
        id: Number(s.id),
        statusDisplay: String(s.statusDisplay ?? ''),
        lang: String(s.langName ?? s.lang ?? ''),
        runtime: String(s.runtime ?? ''),
        memory: String(s.memory ?? ''),
        timestamp: ts < 1e12 ? ts * 1000 : ts
      }
    })
  }

  async getSubmissionDetail(id: number): Promise<SubmissionDetail> {
    const s = await this.client.submission(id)
    return {
      id: s.id,
      code: s.code,
      lang: s.lang?.verboseName ?? s.lang?.name ?? '',
      runtimeDisplay: s.runtimeDisplay ?? '',
      memoryDisplay: s.memoryDisplay ?? '',
      runtimePercentile: s.runtimePercentile ?? null,
      memoryPercentile: s.memoryPercentile ?? null,
      timestamp: s.timestamp
    }
  }

  async getSolutionArticles(slug: string, skip = 0, first = 20): Promise<SolutionArticle[]> {
    const { data } = await this.client.graphql({
      operationName: 'communitySolutions',
      variables: {
        questionSlug: slug,
        skip,
        first,
        query: '',
        orderBy: 'hot',
        languageTags: [],
        topicTags: []
      },
      query: `query communitySolutions($questionSlug: String!, $skip: Int!, $first: Int!, $query: String, $orderBy: TopicSortingOption, $languageTags: [String!], $topicTags: [String!]) {
        questionSolutions(
          filters: { questionSlug: $questionSlug, skip: $skip, first: $first, query: $query, orderBy: $orderBy, languageTags: $languageTags, topicTags: $topicTags }
        ) {
          solutions {
            id
            title
            viewCount
            solutionTags { name }
            post {
              voteCount
              content
              author { username }
            }
            searchMeta { content }
          }
        }
      }`
    })
    const solutions = data?.questionSolutions?.solutions ?? []
    return solutions.map((s: Record<string, unknown>) => {
      const post = s.post as Record<string, unknown> | undefined
      const searchMeta = s.searchMeta as Record<string, unknown> | undefined
      const tags = Array.isArray(s.solutionTags) ? (s.solutionTags as Array<{ name: string }>) : []
      const author = post?.author as Record<string, unknown> | undefined
      return {
        id: Number(s.id),
        title: String(s.title ?? ''),
        content: formatSolutionContent(String(post?.content ?? searchMeta?.content ?? '')),
        viewCount: Number(s.viewCount ?? 0),
        tags: tags.map((t) => t.name),
        author: String(author?.username ?? ''),
        voteCount: Number(post?.voteCount ?? 0)
      }
    })
  }

  async runCode(
    slug: string,
    questionId: number,
    lang: string,
    code: string,
    dataInput: string
  ): Promise<JudgeResult> {
    await throttleSubmit()
    const res = await fetch(`${BASE}/problems/${slug}/interpret_solution/`, {
      method: 'POST',
      headers: headers(this.sess, slug),
      body: JSON.stringify({
        data_input: dataInput,
        lang,
        question_id: questionId,
        test_mode: false,
        typed_code: code
      })
    })
    if (!res.ok) throw new Error(`Run failed: HTTP ${res.status}`)
    const body = (await res.json()) as { interpret_id?: string; interpret_expected_id?: string }
    const checkId = body.interpret_id ?? body.interpret_expected_id
    if (!checkId) throw new Error('Run response missing interpret_id')
    const result = await pollCheck(this.sess, checkId, slug)
    // Older responses leave expected answers out of the run check; they live in the expected check.
    const expectedId = body.interpret_expected_id
    if (!result.expectedAnswer && expectedId && expectedId !== checkId) {
      const expected = await pollCheck(this.sess, expectedId, slug).catch(() => null)
      if (expected?.codeAnswer) result.expectedAnswer = expected.codeAnswer.slice(0, result.totalTestcases)
    }
    return result
  }

  async submitCode(slug: string, questionId: number, lang: string, code: string): Promise<JudgeResult> {
    await throttleSubmit()
    const res = await fetch(`${BASE}/problems/${slug}/submit/`, {
      method: 'POST',
      headers: headers(this.sess, slug),
      body: JSON.stringify({
        lang,
        question_id: questionId,
        typed_code: code,
        test_mode: false,
        judge_type: 'large'
      })
    })
    if (!res.ok) throw new Error(`Submit failed: HTTP ${res.status}`)
    const body = (await res.json()) as { submission_id?: number }
    if (!body.submission_id) throw new Error('Submit response missing submission_id')
    const result = await pollCheck(this.sess, body.submission_id, slug)
    if (result.statusMsg === 'Accepted' && result.runtimePercentile == null) {
      try {
        const detail = await this.client.submission(body.submission_id)
        result.runtimePercentile = detail.runtimePercentile ?? undefined
        result.memoryPercentile = detail.memoryPercentile ?? undefined
      } catch {
        // ponytail: percentiles are a nice-to-have; the verdict already arrived
      }
    }
    return result
  }

  private async gql<T = Record<string, unknown>>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
    const res = (await this.client.graphql({ query, variables })) as {
      data?: T
      errors?: Array<{ message: string }>
    }
    if (res.errors?.length && !res.data) throw new Error(res.errors[0].message)
    if (!res.data) throw new Error('Empty response from LeetCode')
    return res.data
  }

  async listStudyPlans(): Promise<StudyPlanCatalog[]> {
    if (planCatalogCache) return planCatalogCache
    const { studyPlanV2Catalogs } = await this.gql<{
      studyPlanV2Catalogs: Array<{ slug: string; name: string }>
    }>('query { studyPlanV2Catalogs { slug name } }')
    const catalogs = await Promise.all(
      studyPlanV2Catalogs.map(async (c) => {
        const data = await this.gql<{
          studyPlansV2ByCatalog: { studyPlans: Array<Record<string, unknown>> }
        }>(
          `query plans($slug: String!) {
            studyPlansV2ByCatalog(catalogSlug: $slug, offset: 0, limit: 50) {
              studyPlans { slug name highlight questionNum premiumOnly }
            }
          }`,
          { slug: c.slug }
        )
        return {
          slug: c.slug,
          name: c.name,
          plans: data.studyPlansV2ByCatalog.studyPlans.map((p) => ({
            slug: String(p.slug),
            name: String(p.name),
            highlight: String(p.highlight ?? ''),
            questionNum: Number(p.questionNum ?? 0),
            premiumOnly: Boolean(p.premiumOnly)
          }))
        }
      })
    )
    // interview prep (LeetCode 75, Top Interview 150…) first; the rest keep LeetCode's order
    const rank = (c: StudyPlanCatalog) => (c.slug === 'cracking-coding-interview' ? 0 : 1)
    planCatalogCache = catalogs.filter((c) => c.plans.length > 0).sort((a, b) => rank(a) - rank(b))
    return planCatalogCache
  }

  async getStudyPlan(slug: string): Promise<StudyPlanDetail> {
    const { studyPlanV2Detail: p } = await this.gql<{ studyPlanV2Detail: Record<string, any> | null }>(
      `query plan($slug: String!) {
        studyPlanV2Detail(planSlug: $slug) {
          slug name highlight description premiumOnly
          planSubGroups { slug name questions { ${QUESTION_FIELDS} } }
        }
      }`,
      { slug }
    )
    if (!p) throw new Error(`Study plan not found: ${slug}`)
    // studyPlanV2Detail reports every solve as PAST_SOLVED; only the progress query knows which
    // ones count for the current plan run (the green checks on leetcode.com). Null when not joined.
    const progress = await this.gql<{ studyPlanV2ProgressDetail: Record<string, any> | null }>(
      `query progress($slug: String!) {
        studyPlanV2ProgressDetail(planSlug: $slug) {
          studyPlanDetail { planSubGroups { questions { titleSlug status } } }
        }
      }`,
      { slug }
    ).catch(() => null)
    const withRunStatus = runStatusLookup(progress?.studyPlanV2ProgressDetail?.studyPlanDetail?.planSubGroups)

    return {
      slug: p.slug,
      name: p.name,
      highlight: p.highlight ?? '',
      description: p.description ?? '',
      premiumOnly: Boolean(p.premiumOnly),
      groups: (p.planSubGroups ?? []).map((g: Record<string, any>) => ({
        slug: g.slug,
        name: g.name,
        questions: (g.questions ?? []).map((q: Record<string, any>) => mapQuestion(withRunStatus(q)))
      }))
    }
  }

  async getDaily(): Promise<DailyChallenge> {
    const data = await this.gql<{
      activeDailyCodingChallengeQuestion: Record<string, any>
      streakCounter: { streakCount: number; currentDayCompleted: boolean } | null
    }>(`query daily {
      activeDailyCodingChallengeQuestion {
        date userStatus
        question { titleSlug title questionFrontendId difficulty acRate topicTags { name } }
      }
      streakCounter { streakCount currentDayCompleted }
    }`)
    const d = data.activeDailyCodingChallengeQuestion
    const q = d.question
    return {
      date: d.date,
      slug: q.titleSlug,
      title: q.title,
      frontendId: String(q.questionFrontendId),
      difficulty: titleCaseDifficulty(q.difficulty),
      acRate: q.acRate != null ? Number(q.acRate) : null,
      tags: (q.topicTags ?? []).map((t: { name: string }) => t.name),
      solved: d.userStatus === 'Finish' || Boolean(data.streakCounter?.currentDayCompleted),
      streak: data.streakCounter?.streakCount ?? null
    }
  }

  async listFavorites(): Promise<FavoriteList[]> {
    const data = await this.gql<{
      myCreatedFavoriteList: { favorites: Array<Record<string, unknown>> } | null
      myCollectedFavoriteList: { favorites: Array<Record<string, unknown>> } | null
    }>(`query lists {
      myCreatedFavoriteList { favorites { slug name questionNumber isPublicFavorite } }
      myCollectedFavoriteList { favorites { slug name questionNumber isPublicFavorite } }
    }`)
    const map = (collected: boolean) => (f: Record<string, unknown>) => ({
      slug: String(f.slug),
      name: String(f.name),
      questionCount: Number(f.questionNumber ?? 0),
      isPublic: Boolean(f.isPublicFavorite),
      collected
    })
    return [
      ...(data.myCreatedFavoriteList?.favorites ?? []).map(map(false)),
      ...(data.myCollectedFavoriteList?.favorites ?? []).map(map(true))
    ]
  }

  async getFavoriteQuestions(slug: string): Promise<PlanQuestion[]> {
    const out: PlanQuestion[] = []
    for (let skip = 0; ; skip += 100) {
      const { favoriteQuestionList: page } = await this.gql<{
        favoriteQuestionList: { questions: Array<Record<string, unknown>>; hasMore: boolean }
      }>(
        `query listQuestions($slug: String!, $skip: Int!) {
          favoriteQuestionList(favoriteSlug: $slug, filter: {}, limit: 100, skip: $skip) {
            hasMore questions { ${QUESTION_FIELDS} }
          }
        }`,
        { slug, skip }
      )
      out.push(...page.questions.map(mapQuestion))
      if (!page.hasMore || page.questions.length === 0) return out
    }
  }

  async setFavorite(listSlug: string, questionSlug: string, add: boolean): Promise<void> {
    const op = add ? 'addQuestionToFavoriteV2' : 'removeQuestionFromFavoriteV2'
    const data = await this.gql<Record<string, { ok: boolean; error: string | null } | null>>(
      `mutation fav($list: String!, $q: String!) { ${op}(favoriteSlug: $list, questionSlug: $q) { ok error } }`,
      { list: listSlug, q: questionSlug }
    )
    const r = data[op]
    if (!r?.ok) throw new Error(r?.error || 'Could not update list')
  }

  async getEditorial(slug: string): Promise<Editorial> {
    const { question } = await this.gql<{
      question: { solution: { canSeeDetail: boolean; paidOnly: boolean; content: string | null } | null }
    }>(
      `query editorial($slug: String!) {
        question(titleSlug: $slug) { solution { canSeeDetail paidOnly content } }
      }`,
      { slug }
    )
    const sol = question?.solution
    if (!sol?.content || !sol.canSeeDetail) {
      return { available: false, paidOnly: Boolean(sol?.paidOnly), html: '' }
    }
    const codes: Record<string, Array<{ langSlug: string; code: string }>> = {}
    await Promise.all(
      playgroundIds(sol.content).map(async (uuid) => {
        try {
          const data = await this.gql<{ allPlaygroundCodes: Array<{ langSlug: string; code: string }> }>(
            'query pg($uuid: String!) { allPlaygroundCodes(uuid: $uuid) { langSlug code } }',
            { uuid }
          )
          codes[uuid] = data.allPlaygroundCodes ?? []
        } catch {
          codes[uuid] = []
        }
      })
    )
    return { available: true, paidOnly: sol.paidOnly, html: formatEditorialContent(sol.content, codes) }
  }

  async saveNote(slug: string, content: string): Promise<void> {
    const data = await this.gql<{ updateNote: { ok: boolean } | null }>(
      'mutation note($slug: String!, $content: String!) { updateNote(titleSlug: $slug, content: $content) { ok } }',
      { slug, content }
    )
    if (!data.updateNote?.ok) throw new Error('LeetCode rejected the note')
  }
}

let adapter: PlatformAdapter | null = null

export async function getAdapter(sess: AccountSession): Promise<PlatformAdapter> {
  if (!adapter) {
    adapter = new PlatformAdapter(sess)
  } else {
    adapter.updateSession(sess)
  }
  return adapter
}

export function resetAdapter(): void {
  adapter = null
}

export function outcomeFromResult(result: JudgeResult): string {
  const msg = result.statusMsg.toLowerCase()
  if (msg.includes('accepted')) return 'accepted'
  if (msg.includes('time limit')) return 'tle'
  if (msg.includes('wrong')) return 'wrong'
  return 'wrong'
}

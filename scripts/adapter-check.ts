import { mapCheckResult, outcomeFromResult, questionStatus, runStatusLookup } from '../src/main/platform/adapter'
import { formatSolutionContent } from '../src/main/platform/solution-content'

function assert(cond: boolean, msg: string): void {
  if (!cond) throw new Error(msg)
}

assert(outcomeFromResult({ state: 'SUCCESS', statusMsg: 'Accepted', runSuccess: true }) === 'accepted', 'accepted')
assert(outcomeFromResult({ state: 'SUCCESS', statusMsg: 'Time Limit Exceeded', runSuccess: false }) === 'tle', 'tle')
assert(outcomeFromResult({ state: 'SUCCESS', statusMsg: 'Wrong Answer', runSuccess: false }) === 'wrong', 'wrong')

const sample = '# Intuition\\n\\nUse a **hash table**.\\n\\n```python\\nreturn [0, 1]\\n```'
const html = formatSolutionContent(sample)
assert(html.includes('<h1>Intuition</h1>'), 'solution heading')
assert(html.includes('<strong>hash table</strong>'), 'solution bold')
assert(html.includes('solution-code-single'), 'solution code block')

const escaped = "Let\\'s use $$O(n^2)$$ and \\u2191 arrow\\n---\\n![thumb](https://example.com/a.png)"
const rich = formatSolutionContent(escaped)
assert(rich.includes("Let's use"), 'apostrophe')
assert(rich.includes('<sup>2</sup>'), 'math superscript')
assert(rich.includes('↑'), 'unicode arrow')
assert(rich.includes('<hr'), 'horizontal rule')
assert(rich.includes('<img'), 'image')

const multi = '```python\\nx = 1\\n```\\n```java\\nint x = 1;\\n```'
const multiHtml = formatSolutionContent(multi)
assert(multiHtml.includes('solution-code-tabs'), 'code tabs')
assert(multiHtml.includes('Python'), 'python tab')
assert(multiHtml.includes('Java'), 'java tab')

// run check: LeetCode pads per-case arrays with a trailing empty entry
const run = mapCheckResult({
  state: 'SUCCESS',
  total_testcases: 2,
  code_answer: ['1', '2', ''],
  expected_code_answer: ['1', '3', ''],
  std_output_list: ['', '', '']
})
assert(run.codeAnswer?.length === 2, 'code_answer trimmed to case count')
assert(run.expectedAnswer?.join() === '1,3', 'expected_code_answer trimmed')
assert(run.stdOutputList?.length === 2, 'std_output_list trimmed')

// study plans: detail says PAST_SOLVED for everything; the progress query knows the current run
assert(questionStatus('PAST_SOLVED') === 'past', 'past solved')
assert(questionStatus('SOLVED') === 'solved', 'solved')
assert(questionStatus('TO_DO') === 'todo', 'todo')
const withRun = runStatusLookup([{ questions: [{ titleSlug: 'move-zeroes', status: 'SOLVED' }] }])
assert(questionStatus(withRun({ titleSlug: 'move-zeroes', status: 'PAST_SOLVED' }).status) === 'solved', 'run status wins')
assert(questionStatus(withRun({ titleSlug: 'two-sum', status: 'PAST_SOLVED' }).status) === 'past', 'no run status keeps detail')
assert(runStatusLookup(undefined)({ titleSlug: 'x', status: 'TO_DO' }).status === 'TO_DO', 'not joined')

console.log('adapter self-check ok')

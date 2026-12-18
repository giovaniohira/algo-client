import { useEffect, useMemo, useState } from 'react'
import type { JudgeResult } from '../../../preload/index.d'
import { judgeErrorDetail } from '../lib/judge-result'
import {
  fieldsToInput,
  linesToFields,
  paramNamesFromSnippet,
  parseExampleTestcases
} from '../lib/test-cases'

interface Props {
  error: string | null
  runResult: JudgeResult | null
  submitOutcome: string | null
  testInput: string
  onTestInputChange: (value: string) => void
  sampleTestCase: string
  exampleTestcases: string
  starterCode?: string
  collapsed?: boolean
  onCollapsedChange?: (collapsed: boolean) => void
  runTick?: number
  /** right side of the header, e.g. `draft saved · Ln 8, Col 32` */
  status?: string
}

type Tab = 'testcase' | 'result'

function statusTone(result: JudgeResult | null, submitOutcome: string | null): 'ok' | 'bad' | 'warn' {
  if (submitOutcome === 'accepted') return 'ok'
  const msg = (submitOutcome ?? result?.statusMsg ?? '').toLowerCase()
  if (msg.includes('accept')) return 'ok'
  if (msg.includes('time limit') || msg.includes('memory limit')) return 'warn'
  return 'bad'
}

function metric(result: JudgeResult | null, kind: 'runtime' | 'memory'): string | null {
  if (!result) return null
  if (kind === 'runtime') {
    const base = result.statusRuntime ?? (result.runtimeMs != null ? `${result.runtimeMs} ms` : null)
    if (!base || base === 'N/A') return null
    return result.runtimePercentile != null ? `${base} (beats ${result.runtimePercentile.toFixed(1)}%)` : base
  }
  const base = result.statusMemory ?? (result.memoryKb ? `${(result.memoryKb / 1024).toFixed(1)} MB` : null)
  if (!base || base === 'N/A' || base === '0B') return null
  return result.memoryPercentile != null ? `${base} (beats ${result.memoryPercentile.toFixed(1)}%)` : base
}

const LABEL_W = 9

/** `input / output / expected / stdout` block, labels padded so values line up. */
function CaseBlock({ rows }: { rows: Array<[string, string | undefined, boolean?]> }) {
  return (
    <pre className="run-case">
      {rows.map(([label, value, strong], i) => (
        <span key={label}>
          {i > 0 && '\n'}
          <span className="run-case-label">{label.padEnd(LABEL_W)}</span>
          {value == null || value === '' ? (
            <span className="run-case-empty">(empty)</span>
          ) : (
            <span className={strong ? 'run-case-strong' : undefined}>{value.split('\n').join(`\n${' '.repeat(LABEL_W)}`)}</span>
          )}
        </span>
      ))}
    </pre>
  )
}

export function OutputPanel({
  error,
  runResult,
  submitOutcome,
  testInput,
  onTestInputChange,
  sampleTestCase,
  exampleTestcases,
  starterCode = '',
  collapsed: collapsedProp,
  onCollapsedChange,
  runTick = 0,
  status
}: Props) {
  const [collapsedLocal, setCollapsedLocal] = useState(false)
  const collapsed = collapsedProp ?? collapsedLocal
  const setCollapsed = onCollapsedChange ?? setCollapsedLocal
  const [tab, setTab] = useState<Tab>('testcase')
  const [activeCase, setActiveCase] = useState(0)
  const [cases, setCases] = useState<string[]>([''])
  const [runCases, setRunCases] = useState<string[]>([])
  const [resultCase, setResultCase] = useState(0)

  const paramNames = useMemo(() => paramNamesFromSnippet(starterCode), [starterCode])

  const parsedCases = useMemo(() => {
    const raw = exampleTestcases.trim() || sampleTestCase.trim()
    const parsed = parseExampleTestcases(raw, paramNames.length)
    return parsed.length ? parsed : ['']
  }, [exampleTestcases, sampleTestCase, paramNames.length])

  const caseFields = useMemo(
    () => cases.map((c) => linesToFields(c.split('\n'), paramNames)),
    [cases, paramNames]
  )

  // Run sends every case at once, like LeetCode: the judge input is all cases' lines joined.
  const commitCases = (next: string[]) => {
    setCases(next)
    onTestInputChange(next.join('\n'))
  }

  useEffect(() => {
    commitCases(parsedCases)
    setActiveCase(0)
  }, [parsedCases]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (runTick === 0) return
    setTab('result')
    setRunCases(cases)
    setResultCase(0)
  }, [runTick]) // eslint-disable-line react-hooks/exhaustive-deps

  const addCase = (value?: string) => {
    const blank = value ?? (paramNames.length ? paramNames.map(() => '').join('\n') : '')
    const next = [...cases, blank]
    commitCases(next)
    setActiveCase(next.length - 1)
  }

  const removeCase = (idx: number) => {
    if (cases.length <= 1) return
    const next = cases.filter((_, i) => i !== idx)
    commitCases(next)
    setActiveCase(Math.min(activeCase, next.length - 1))
  }

  const updateField = (caseIdx: number, fieldIdx: number, value: string) => {
    const fields = [...caseFields[caseIdx]]
    fields[fieldIdx] = { ...fields[fieldIdx], value }
    const next = [...cases]
    next[caseIdx] = fieldsToInput(fields)
    commitCases(next)
    setActiveCase(caseIdx)
  }

  const activeFields = caseFields[activeCase] ?? []
  const detail = judgeErrorDetail(runResult)
  const tone = statusTone(runResult, submitOutcome)
  const isSubmit = submitOutcome != null

  // Per-case view only for a plain Run with answers back from the judge.
  // LeetCode pads code_answer with a trailing empty entry; total_testcases is the real count.
  const answers = !isSubmit && !detail ? runResult?.codeAnswer ?? [] : []
  const caseCount = answers.length
  const caseOk = (i: number) => runResult?.compareResult?.[i] === '1'
  const shownCase = Math.min(resultCase, Math.max(caseCount - 1, 0))
  const inputText = (raw: string | undefined) =>
    raw == null
      ? undefined
      : linesToFields(raw.split('\n'), paramNames)
          .map((f) => `${f.name} = ${f.value}`)
          .join('\n')

  const statusText = isSubmit
    ? submitOutcome === 'accepted'
      ? 'accepted'
      : submitOutcome
    : runResult?.statusMsg ?? ''
  const meta = [
    !isSubmit && runResult?.totalCorrect != null && runResult.totalTestcases != null
      ? `${runResult.totalCorrect}/${runResult.totalTestcases} cases`
      : null,
    isSubmit && runResult?.totalCorrect != null && runResult.totalTestcases != null && submitOutcome !== 'accepted'
      ? `${runResult.totalCorrect}/${runResult.totalTestcases} tests passed`
      : null,
    metric(runResult, 'runtime'),
    metric(runResult, 'memory')
  ].filter(Boolean)

  return (
    <div className={`output-panel ${collapsed ? 'collapsed' : ''}`}>
      <div className="output-header">
        <div className="output-tabs">
          <button
            type="button"
            className={`output-tab ${tab === 'testcase' ? 'active' : ''}`}
            onClick={() => setTab('testcase')}
          >
            testcase
          </button>
          <button
            type="button"
            className={`output-tab ${tab === 'result' ? 'active' : ''}`}
            onClick={() => setTab('result')}
          >
            result
          </button>
        </div>
        {status && <span className="output-status">{status}</span>}
        <button
          type="button"
          className="btn btn-ghost btn-sm output-collapse"
          onClick={() => setCollapsed(!collapsed)}
          aria-label={collapsed ? 'Expand output' : 'Collapse output'}
        >
          {collapsed ? '▲' : '▼'}
        </button>
      </div>

      {!collapsed && tab === 'testcase' && (
        <>
          <div className="testcase-cases">
            {cases.map((_, i) => (
              <button
                key={i}
                type="button"
                className={`testcase-case-tab ${activeCase === i ? 'active' : ''}`}
                onClick={() => setActiveCase(i)}
                onAuxClick={(e) => {
                  if (e.button === 1) removeCase(i)
                }}
                title={cases.length > 1 ? 'Middle-click to remove' : undefined}
              >
                case {i + 1}
              </button>
            ))}
            <button type="button" className="testcase-case-add" onClick={() => addCase()} aria-label="Add test case">
              + add
            </button>
          </div>

          <div className="output-body output-testcase-body">
            <div className="testcase-fields">
              {paramNames.length === 0 && activeFields.length === 0 ? (
                <textarea
                  className="testcase-field-input testcase-field-textarea"
                  value={testInput}
                  onChange={(e) => onTestInputChange(e.target.value)}
                  spellCheck={false}
                  placeholder="No sample test cases for this problem."
                />
              ) : (
                activeFields.map((field, i) => (
                  <label key={i} className="testcase-field">
                    <span className="testcase-field-name">{field.name} =</span>
                    <input
                      className="testcase-field-input"
                      value={field.value}
                      onChange={(e) => updateField(activeCase, i, e.target.value)}
                      spellCheck={false}
                    />
                  </label>
                ))
              )}
            </div>
          </div>
        </>
      )}

      {!collapsed && tab === 'result' && (
        <div className="output-body output-result-body run-body">
          {error && <p className="run-line run-bad">error: {error}</p>}

          {(runResult || submitOutcome) && (
            <p className="run-line">
              <span className="run-prompt">$ {isSubmit ? 'submit' : 'run'}</span>{' '}
              <span className={`run-status run-${tone}`}>
                {tone === 'ok' ? '✓' : '✗'} {(statusText ?? '').toLowerCase()}
              </span>
              {meta.length > 0 && <span className="run-meta"> {meta.join(' · ')}</span>}
            </p>
          )}

          {detail && <pre className="run-case run-detail">{detail}</pre>}

          {caseCount > 0 && (
            <>
              <div className="testcase-cases run-cases">
                {answers.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    className={`testcase-case-tab${shownCase === i ? ' active' : ''}${caseOk(i) ? '' : ' is-fail'}`}
                    onClick={() => setResultCase(i)}
                  >
                    case {i + 1} {caseOk(i) ? '✓' : '✗'}
                  </button>
                ))}
              </div>
              <CaseBlock
                rows={[
                  ['input', inputText(runCases[shownCase])],
                  ['output', answers[shownCase], true],
                  ['expected', runResult?.expectedAnswer?.[shownCase], true],
                  ['stdout', runResult?.stdOutputList?.[shownCase]]
                ]}
              />
            </>
          )}

          {isSubmit && submitOutcome !== 'accepted' && runResult?.lastTestcase && (
            <>
              <CaseBlock
                rows={
                  detail
                    ? [['input', inputText(runResult.lastTestcase)]]
                    : [
                        ['input', inputText(runResult.lastTestcase)],
                        ['output', runResult.codeOutput?.join('\n'), true],
                        ['expected', runResult.expectedOutput, true],
                        ['stdout', runResult.stdOutput]
                      ]
                }
              />
              <button
                type="button"
                className="testcase-case-add run-add"
                onClick={() => {
                  addCase(runResult.lastTestcase!)
                  setTab('testcase')
                }}
              >
                + add as case
              </button>
            </>
          )}

          {!error && !runResult && !submitOutcome && (
            <p className="run-line run-meta">
              <span className="run-prompt">$</span> run or submit to see results here.
            </p>
          )}
        </div>
      )}
    </div>
  )
}

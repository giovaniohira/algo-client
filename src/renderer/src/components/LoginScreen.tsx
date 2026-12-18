import { useEffect, useState } from 'react'
import { FadeIn } from './FadeIn'
import { LogoMark } from './LogoMark'
import { TitleBar } from './TitleBar'
import { TitleBarBrand } from './TitleBarBrand'
import { api, hasApi } from '../lib/api'

const LANG_COUNT = 7

interface Props {
  error: string | null
  loggingIn?: boolean
  onLogin: () => void
}

function formatCount(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, '')}k+`
  return n.toLocaleString()
}

export function LoginScreen({ error, loggingIn = false, onLogin }: Props) {
  const [problemTotal, setProblemTotal] = useState<number | null>(null)

  useEffect(() => {
    if (!hasApi()) return
    api()
      .catalogStatus()
      .then((s) => {
        if (s.total > 0) setProblemTotal(s.total)
      })
      .catch(() => {})
  }, [])

  return (
    <div className="screen screen-chrome">
      <TitleBar minimal>
        <TitleBarBrand />
      </TitleBar>
      <div className="screen-body term-page term-login">
        <FadeIn className="term-wrap" delay={60}>
          <div className="term-head">
            <span className="term-prompt" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <LogoMark size={28} />
              ~/algo-client <span className="term-caret">❯</span> algo-client --login
            </span>
          </div>

          <h1 className="term-login-headline">
            LeetCode,
            <br />
            on your <span className="term-accent">desktop</span>.
          </h1>
          <p className="term-muted" style={{ margin: 0, fontSize: 15 }}>
            A focused environment to solve problems without browser distractions.
          </p>

          <dl className="term-kv">
            <dt>problems</dt>
            <dd>{problemTotal ? formatCount(problemTotal) : '—'}</dd>
            <dt>languages</dt>
            <dd>{LANG_COUNT}</dd>
            <dt>account</dt>
            <dd>your existing LeetCode login</dd>
          </dl>

          <div className="term-section" style={{ gap: 12 }}>
            {error && (
              <p className="term-error" role="alert">
                error: {error}
              </p>
            )}
            <button type="button" className="term-cta" onClick={onLogin} disabled={loggingIn} style={{ fontSize: 15, padding: '14px 22px' }}>
              {loggingIn ? '… waiting for sign-in' : '❯ continue with LeetCode'}
            </button>
          </div>

          <span className="term-muted" style={{ fontSize: 12 }}>
            # not affiliated with, endorsed by, or connected to LeetCode.
          </span>
        </FadeIn>
      </div>
    </div>
  )
}

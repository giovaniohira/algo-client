import { useState } from 'react'
import type { LeetCodeBadge, Profile } from '../../../preload/index.d'
import { ensureFirstLogin } from '../lib/recent'
import { DiffStats, Heatmap } from './Term'

interface Props {
  profile: Profile
  onLogout: () => void
}

function badgeIconUrl(icon?: string | null): string | null {
  if (!icon) return null
  if (icon.startsWith('http')) return icon
  if (icon.startsWith('//')) return `https:${icon}`
  return `https://leetcode.com${icon.startsWith('/') ? '' : '/'}${icon}`
}

function Badge({ badge, active }: { badge: LeetCodeBadge; active: boolean }) {
  const src = badgeIconUrl(badge.icon)
  return (
    <div className="term-badge" title={badge.displayName}>
      {src ? (
        <img src={src} alt="" decoding="async" onLoad={(e) => e.currentTarget.classList.add('is-loaded')} />
      ) : (
        <span className="term-badge-fallback" aria-hidden="true">★</span>
      )}
      <span className="term-badge-name">{badge.displayName}</span>
      {active && <span className="term-tag term-tag-accent">active</span>}
    </div>
  )
}

export function ProfileScreen({ profile, onLogout }: Props) {
  const [memberSince] = useState(() =>
    new Date(ensureFirstLogin()).toLocaleDateString('en-US', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    })
  )
  const initials = profile.username.slice(0, 2).toUpperCase()
  const badges = profile.badges ?? []
  const activeBadge = profile.activeBadge?.displayName ? profile.activeBadge : null
  const profileUrl = `https://leetcode.com/u/${profile.username}/`

  return (
    <div className="term-page">
      <div className="term-wrap">
        <div className="term-head">
          <span className="term-prompt">
            ~/algo-client <span className="term-caret">❯</span> whoami --verbose
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginTop: 6 }}>
            {profile.avatarUrl ? (
              <img className="term-avatar" src={profile.avatarUrl} alt="" />
            ) : (
              <span className="term-avatar term-avatar-fallback" aria-hidden="true">{initials}</span>
            )}
            <h1 className="term-h1">
              {profile.username}
              {profile.isPremium && <span className="term-tag term-tag-accent">premium</span>}
              <span className="term-h1-sub">· {profile.solved.toLocaleString('en-US')} solved</span>
            </h1>
          </div>
        </div>

        <section className="term-cols">
          <div className="term-section">
            <span className="term-label"># account</span>
            <dl className="term-kv">
              <dt>username</dt>
              <dd>{profile.username}</dd>
              <dt>plan</dt>
              <dd>{profile.isPremium ? 'premium' : 'free'}</dd>
              <dt>rank</dt>
              <dd>{profile.ranking > 0 ? profile.ranking.toLocaleString('en-US') : '—'}</dd>
              <dt>member</dt>
              <dd>since {memberSince}</dd>
              <dt>badge</dt>
              <dd>{activeBadge ? activeBadge.displayName : '—'}</dd>
              <dt>status</dt>
              <dd>
                <span className="t-easy">●</span> signed in
              </dd>
            </dl>
          </div>

          <div className="term-section">
            <span className="term-label"># solves</span>
            <DiffStats easy={profile.solvedEasy} medium={profile.solvedMedium} hard={profile.solvedHard} />
          </div>
        </section>

        <section className="term-section">
          <span className="term-label"># activity, last 12 months</span>
          <Heatmap calendar={profile.submissionCalendar} />
        </section>

        <section className="term-section">
          <span className="term-label">
            <span># badges</span>
            <span>{badges.length}</span>
          </span>
          {badges.length === 0 ? (
            <p className="term-empty">no badges yet.</p>
          ) : (
            <div className="term-badges">
              {badges.map((b) => (
                <Badge key={b.id} badge={b} active={activeBadge?.id === b.id} />
              ))}
            </div>
          )}
        </section>

        <div className="term-keys">
          <a className="term-key" href={profileUrl} target="_blank" rel="noreferrer">
            <span className="term-accent">→</span> open on leetcode
          </a>
          <button type="button" className="term-key term-key-danger" onClick={onLogout}>
            ⏻ sign out
          </button>
          <span className="term-keys-end">unofficial client · data via leetcode api</span>
        </div>
      </div>
    </div>
  )
}

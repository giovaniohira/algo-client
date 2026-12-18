export type AppView = 'home' | 'study' | 'workspace' | 'profile'

interface Props {
  active: AppView
  onNavigate: (view: AppView) => void
}

const ITEMS: Array<{ view: AppView; label: string; glyph: string }> = [
  { view: 'home', label: 'Home', glyph: '~' },
  { view: 'study', label: 'Study', glyph: '§' },
  { view: 'workspace', label: 'Problems', glyph: '</>' },
  { view: 'profile', label: 'Profile', glyph: '@' }
]

export function AppNav({ active, onNavigate }: Props) {
  return (
    <nav className="app-nav" aria-label="Main navigation">
      {ITEMS.map(({ view, label, glyph }) => (
        <button
          key={view}
          type="button"
          className={`app-nav-btn${active === view ? ' is-active' : ''}`}
          onClick={() => onNavigate(view)}
          aria-label={label}
          aria-current={active === view ? 'page' : undefined}
          title={label}
        >
          <span aria-hidden="true" data-glyph={glyph}>{glyph}</span>
        </button>
      ))}
    </nav>
  )
}

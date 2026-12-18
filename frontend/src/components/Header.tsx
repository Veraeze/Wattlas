import type { Route } from '../lib/router'
import { navigate } from '../lib/router'
import { Search } from './Search'
import './Header.css'

const LINKS = [
  { page: 'atlas', path: '/', label: 'Atlas' },
  { page: 'compare', path: '/compare', label: 'Compare' },
  { page: 'transition', path: '/transition', label: 'Transition' },
] as const

export function Link({ to, children, className, current }: { to: string; children: React.ReactNode; className?: string; current?: boolean }) {
  return (
    <a
      href={to}
      className={className}
      aria-current={current ? 'page' : undefined}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return
        e.preventDefault()
        navigate(to)
      }}
    >
      {children}
    </a>
  )
}

function Mark() {
  // A globe drawn the way old atlases drew them: one circle, two meridians.
  return (
    <svg className="mark" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" />
      <ellipse cx="12" cy="12" rx="4.2" ry="9.5" />
      <path d="M2.5 12h19" />
    </svg>
  )
}

export function Header({ route }: { route: Route }) {
  return (
    <header className="site-header">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Link to="/" className="wordmark">
        <Mark />
        <span>Wattlas</span>
      </Link>
      <nav aria-label="Main">
        {LINKS.map((l) => (
          <Link key={l.page} to={l.path} current={route.page === l.page} className={route.page === l.page ? 'nav-link is-current' : 'nav-link'}>
            {l.label}
          </Link>
        ))}
      </nav>
      <Search />
    </header>
  )
}

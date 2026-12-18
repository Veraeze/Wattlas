import { useEffect, useState } from 'react'

// A tiny router: the app has four kinds of page, so a library would be more
// code than the problem. Paths: /, /country/NGA, /compare, /transition.

export type Route =
  | { page: 'atlas' }
  | { page: 'country'; code: string }
  | { page: 'compare' }
  | { page: 'transition' }
  | { page: 'missing' }

export function parse(path: string): Route {
  const parts = path.split('/').filter(Boolean)
  if (parts.length === 0) return { page: 'atlas' }
  if (parts[0] === 'country' && parts[1]) return { page: 'country', code: parts[1].toUpperCase() }
  if (parts[0] === 'compare') return { page: 'compare' }
  if (parts[0] === 'transition') return { page: 'transition' }
  return { page: 'missing' }
}

export function navigate(path: string, { replace = false } = {}): void {
  if (path === window.location.pathname + window.location.search) return
  if (replace) window.history.replaceState(null, '', path)
  else window.history.pushState(null, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
  if (!replace) window.scrollTo({ top: 0 })
}

export function useRoute(): Route {
  return parse(useLocation().path)
}

// The current path and query string, kept in step with the address bar.
export function useLocation(): { path: string; search: URLSearchParams } {
  const [href, setHref] = useState(window.location.pathname + window.location.search)
  useEffect(() => {
    const update = () => setHref(window.location.pathname + window.location.search)
    window.addEventListener('popstate', update)
    return () => window.removeEventListener('popstate', update)
  }, [])
  const [path, query = ''] = href.split('?')
  return { path, search: new URLSearchParams(query) }
}

// Places chosen on Compare and Transition live in the address (?c=NGA,GHA),
// so a view can be shared or bookmarked.
export function codesFrom(search: URLSearchParams): string[] {
  return (search.get('c') ?? '').split(',').map((c) => c.trim().toUpperCase()).filter(Boolean)
}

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

export function navigate(path: string): void {
  if (path === window.location.pathname) return
  window.history.pushState(null, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
  window.scrollTo({ top: 0 })
}

export function useRoute(): Route {
  const [path, setPath] = useState(window.location.pathname)
  useEffect(() => {
    const update = () => setPath(window.location.pathname)
    window.addEventListener('popstate', update)
    return () => window.removeEventListener('popstate', update)
  }, [])
  return parse(path)
}

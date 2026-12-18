import { useEffect } from 'react'

// The browser tab names the page, so history and bookmarks read well.
export function useTitle(title: string | null) {
  useEffect(() => {
    document.title = title ? `${title} · Wattlas` : 'Wattlas'
  }, [title])
}

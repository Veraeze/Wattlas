import { useEffect, useState } from 'react'

const QUERY = '(max-width: 720px)'

// On phones the end-of-line labels are hidden (the key below does their job),
// so charts can use the full width.
export function useNarrow(): boolean {
  const media = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(QUERY) : null
  const [narrow, setNarrow] = useState(media?.matches ?? false)
  useEffect(() => {
    if (!media) return
    const update = () => setNarrow(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return narrow
}

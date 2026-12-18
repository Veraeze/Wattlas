import { api } from '../api/client'
import type { Source } from '../api/types'
import { useApi } from '../api/useApi'

export function useSources(): Record<string, Source> {
  const meta = useApi(api.meta, 'meta')
  if (meta.state !== 'ready') return {}
  return Object.fromEntries(meta.data.sources.map((s) => [s.id, s]))
}

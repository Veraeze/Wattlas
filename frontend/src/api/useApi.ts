import { useEffect, useState } from 'react'

export type Loadable<T> =
  | { state: 'loading' }
  | { state: 'ready'; data: T }
  | { state: 'error'; message: string }

// Runs a request whenever `key` changes and keeps the last answer on screen
// until the new one arrives, so moving the year never flashes an empty page.
export function useApi<T>(request: () => Promise<T>, key: string): Loadable<T> & { stale: boolean } {
  const [result, setResult] = useState<{ key: string; value: Loadable<T> }>({ key: '', value: { state: 'loading' } })

  useEffect(() => {
    let live = true
    request().then(
      (data) => live && setResult({ key, value: { state: 'ready', data } }),
      (error: Error) => live && setResult({ key, value: { state: 'error', message: error.message } }),
    )
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return { ...result.value, stale: result.key !== key }
}

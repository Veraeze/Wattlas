import type { Mix } from '../api/types'
import { foldParts, SOURCE_LABEL } from './sources'

// One plain sentence that says the most telling thing about a place's power.
export function electricitySentence(name: string, mix: Mix): string | null {
  if (mix.status !== 'ok' || mix.parts.length === 0) return null
  const parts = foldParts(mix.parts).sort((a, b) => b.share - a.share)
  const top = parts[0]
  const share = Math.round(top.share)
  const who = name === 'World' ? 'the world’s' : `${name}’s`
  const label = SOURCE_LABEL[top.key]
  if (share >= 95) return `Almost all of ${who} electricity comes from ${label.toLowerCase()}.`
  const verb = label.includes(' and ') ? 'generate' : 'generates'
  return `${label} ${verb} ${share}% of ${who} electricity.`
}

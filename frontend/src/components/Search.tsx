import { useId, useMemo, useRef, useState } from 'react'
import { api } from '../api/client'
import type { Entity } from '../api/types'
import { useApi } from '../api/useApi'
import { navigate } from '../lib/router'
import './Search.css'

const MAX_RESULTS = 8

function matches(entities: Entity[], query: string): Entity[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  const starts = entities.filter((e) => e.name.toLowerCase().startsWith(q))
  const contains = entities.filter((e) => !e.name.toLowerCase().startsWith(q) && e.name.toLowerCase().includes(q))
  return [...starts, ...contains].slice(0, MAX_RESULTS)
}

interface Props {
  label?: string                     // accessible name and placeholder
  onPick?: (entity: Entity) => void  // default: open the country's page
  exclude?: string[]                 // codes already chosen
  className?: string
}

export function Search({ label = 'Find a country', onPick, exclude = [], className }: Props = {}) {
  const entities = useApi(api.entities, 'entities')
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [open, setOpen] = useState(false)
  const listId = useId()
  const input = useRef<HTMLInputElement>(null)

  const excluded = exclude.join()
  const results = useMemo(
    () => (entities.state === 'ready' ? matches(entities.data.filter((e) => !excluded.split(',').includes(e.code)), query) : []),
    [entities, query, excluded],
  )

  function go(entity: Entity) {
    setQuery('')
    setOpen(false)
    if (onPick) onPick(entity)
    else {
      input.current?.blur()
      navigate(`/country/${entity.code}`)
    }
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive((i) => Math.min(i + 1, results.length - 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((i) => Math.max(i - 1, 0))
    } else if (event.key === 'Enter' && results[active]) {
      go(results[active])
    } else if (event.key === 'Escape') {
      setOpen(false)
    }
  }

  const showList = open && results.length > 0
  return (
    <div className={className ? `search ${className}` : 'search'}>
      <svg className="search-icon" viewBox="0 0 16 16" aria-hidden="true">
        <circle cx="7" cy="7" r="4.5" />
        <path d="M10.5 10.5 14 14" />
      </svg>
      <input
        ref={input}
        type="search"
        role="combobox"
        aria-label={label}
        aria-expanded={showList}
        aria-controls={listId}
        aria-activedescendant={showList ? `${listId}-${active}` : undefined}
        aria-autocomplete="list"
        placeholder={label}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          setActive(0)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={onKeyDown}
      />
      {showList && (
        <ul className="search-results" id={listId} role="listbox">
          {results.map((e, i) => (
            <li
              key={e.code}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(ev) => {
                ev.preventDefault()
                go(e)
              }}
              onMouseEnter={() => setActive(i)}
            >
              <span>{e.name}</span>
              <span className="search-meta">{e.kind === 'country' ? e.continent : e.kind === 'world' ? '' : 'Continent'}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

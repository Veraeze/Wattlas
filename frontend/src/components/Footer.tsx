import { api } from '../api/client'
import { useApi } from '../api/useApi'
import './Footer.css'

export function Footer() {
  const meta = useApi(api.meta, 'meta')
  if (meta.state !== 'ready') return null
  // One credit per publisher: "U.S. EIA and Energy Institute" adds only the EIA.
  const seen = new Set<string>()
  const shown = meta.data.sources
    .filter((s) => s.id !== 'natural_earth' && s.id !== 'owid_population')
    .flatMap((s) => s.publisher.split(' and ').map((publisher) => ({ ...s, id: `${s.id}-${publisher}`, publisher })))
    .filter((s) => !seen.has(s.publisher) && seen.add(s.publisher))
  const date = new Date(`${meta.data.dataset_version}T00:00:00`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
  return (
    <footer className="site-footer">
      <p>
        Data from{' '}
        {shown.map((s, i) => (
          <span key={s.id}>
            <a href={s.url} target="_blank" rel="noreferrer">
              {s.publisher}
            </a>
            {i < shown.length - 2 ? ', ' : i === shown.length - 2 ? ' and ' : ''}
          </span>
        ))}
        , via <a href="https://ourworldindata.org/energy" target="_blank" rel="noreferrer">Our World in Data</a>. Map from{' '}
        <a href="https://www.naturalearthdata.com" target="_blank" rel="noreferrer">Natural Earth</a>. Dataset of {date}.
      </p>
    </footer>
  )
}

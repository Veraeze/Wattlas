import { fireEvent, render, waitFor, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { clearCache } from '../src/api/client'
import App from '../src/App'
import { fakeApi } from './fakeApi'

let calls: string[]

beforeEach(() => {
  clearCache()
  calls = fakeApi()
  window.history.replaceState(null, '', '/')
})

describe('atlas', () => {
  it('opens on low-carbon power in the best-covered year', async () => {
    render(<App />)
    expect(await screen.findByRole('heading', { level: 1, name: /Low-carbon sources made 41% of the world’s electricity in 2024/ })).toBeInTheDocument()
    expect(calls).toContain('/api/map?indicator=electricity.low_carbon.share&year=2024')
    expect(await screen.findByText(/195 countries reported for 2024/)).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Low-carbon power' })).toHaveAttribute('aria-checked', 'true')
  })

  it('switches what the map shows', async () => {
    render(<App />)
    await screen.findByText(/195 countries reported/)
    await userEvent.click(screen.getByRole('radio', { name: 'Oil production' }))
    expect(await screen.findByRole('heading', { level: 1, name: /The world produced .* TWh of oil in 2024/ })).toBeInTheDocument()
    expect(screen.getByText('None')).toBeInTheDocument() // legend: zero is not "no data"
  })

  it('shows the world figures with years and sources', async () => {
    render(<App />)
    const world = await screen.findByRole('region', { name: 'The world in numbers' })
    expect(within(world).getByText('164,494')).toBeInTheDocument()
    expect((await within(world).findAllByText('2024 · Ember')).length).toBe(2)
  })
})

describe('search', () => {
  it('finds a country and opens its page', async () => {
    render(<App />)
    const box = screen.getByRole('combobox', { name: 'Find a country' })
    await userEvent.type(box, 'nige')
    const options = await screen.findAllByRole('option')
    expect(options[0]).toHaveTextContent('Niger')
    await userEvent.keyboard('{ArrowDown}{Enter}')
    expect(window.location.pathname).toBe('/country/NGA')
    expect(await screen.findByRole('heading', { level: 1, name: 'Nigeria' })).toBeInTheDocument()
  })
})

describe('country page', () => {
  it('says the telling thing and labels every figure', async () => {
    window.history.replaceState(null, '', '/country/NGA')
    render(<App />)
    expect(await screen.findByText('Gas generates 69% of Nigeria’s electricity.')).toBeInTheDocument()
    expect(screen.getByText(/238 million people/)).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Gas 69%, Hydro 31%/ })).toBeInTheDocument()
  })

  it('explains a missing energy breakdown instead of drawing one', async () => {
    window.history.replaceState(null, '', '/country/NGA')
    render(<App />)
    expect(await screen.findByText(/doesn’t publish a source breakdown of Nigeria’s total energy/)).toBeInTheDocument()
  })

  it('shows a full energy mix where one exists', async () => {
    window.history.replaceState(null, '', '/country/NOR')
    render(<App />)
    expect(await screen.findByRole('img', { name: /Hydro 46%/ })).toBeInTheDocument()
  })

  it('asks for the chosen year', async () => {
    window.history.replaceState(null, '', '/country/NGA')
    render(<App />)
    const ruler = await screen.findByRole('slider', { name: 'Year' })
    fireEvent.change(ruler, { target: { value: '2010' } })
    await waitFor(() => expect(calls).toContain('/api/entities/NGA/profile?year=2010'))
  })

  it('handles an unknown place', async () => {
    window.history.replaceState(null, '', '/country/ZZZ')
    render(<App />)
    expect(await screen.findByText('No place with code ZZZ.')).toBeInTheDocument()
  })
})

describe('history', () => {
  it('charts how the country’s electricity has changed', async () => {
    window.history.replaceState(null, '', '/country/NGA')
    render(<App />)
    expect(await screen.findByRole('heading', { name: 'Over time' })).toBeInTheDocument()
    expect(screen.getByText('Fossil fuels made 62% of Nigeria’s electricity in 2000 and 69% in 2025.')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Share of Nigeria’s electricity by source, 2000 to 2025\. In 2025: Gas 69%, Hydro 31%/ })).toBeInTheDocument()
  })
})

describe('compare', () => {
  it('starts from a suggestion and lists the places side by side', async () => {
    window.history.replaceState(null, '', '/compare')
    render(<App />)
    await userEvent.click(await screen.findByRole('button', { name: 'Nigeria, Ghana, South Africa' }))
    expect(window.location.search).toBe('?c=NGA,GHA,ZAF')
    expect(await screen.findByRole('button', { name: 'Remove Ghana' })).toBeInTheDocument()
    const table = await screen.findByRole('table')
    expect(within(table).getByRole('columnheader', { name: 'South Africa' })).toBeInTheDocument()
    expect(within(table).getByText('699 g/kWh')).toBeInTheDocument()
  })

  it('removes a place', async () => {
    window.history.replaceState(null, '', '/compare?c=NGA,GHA,ZAF')
    render(<App />)
    await userEvent.click(await screen.findByRole('button', { name: 'Remove Ghana' }))
    expect(window.location.search).toBe('?c=NGA,ZAF')
  })
})

describe('transition', () => {
  it('leads with the growth of wind and solar and ranks the biggest shifts', async () => {
    window.history.replaceState(null, '', '/transition')
    render(<App />)
    expect(await screen.findByRole('heading', { level: 1, name: 'Wind and solar made 17% of the world’s electricity in 2025, up from 4.5% in 2015.' })).toBeInTheDocument()
    const list = await screen.findByRole('list', { name: /rose most from 2015 to 2024/ })
    expect(within(list).getAllByRole('listitem')).toHaveLength(10)
    expect(within(list).getAllByRole('link')[0]).toHaveTextContent('Portugal')
  })
})

describe('page basics', () => {
  it('names the page in the browser tab and marks the current link', async () => {
    window.history.replaceState(null, '', '/country/NGA')
    render(<App />)
    await screen.findByRole('heading', { level: 1, name: 'Nigeria' })
    expect(document.title).toBe('Nigeria · Wattlas')
    expect(screen.getByRole('link', { name: 'Skip to content' })).toHaveAttribute('href', '#main')
  })

  it('skips an unknown code on Compare but keeps the rest', async () => {
    window.history.replaceState(null, '', '/compare?c=XXX')
    render(<App />)
    expect(await screen.findByText('No place with code XXX.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Nigeria, Ghana, South Africa' })).toBeInTheDocument()
  })
})

// The indicators the atlas can colour the map by, and how each is classed.
// Classed (stepped) colours rather than a smooth gradient: readers can match a
// country to a legend step, which a gradient does not allow.

export type Ramp = 'clean' | 'carbon' | 'energy'

export const RAMPS: Record<Ramp, string[]> = {
  clean: ['#195f54', '#218373', '#3ca694', '#6ec7b6', '#ade5d9'],
  carbon: ['#734534', '#9e5f48', '#c67c63', '#e6a189', '#fbcbba'],
  energy: ['#375479', '#4c73a5', '#6795cf', '#8db7ed', '#bfdafd'],
}

// A real zero (for example "no oil production"): a flat dim grey, distinct from hatched no data.
export const ZERO_COLOR = '#2c2d30'

export interface MapIndicator {
  id: string
  name: string            // the switcher label
  ramp: Ramp
  breaks: number[]        // four upper bounds -> five classes
  zeroIsNone: boolean     // show exact zero as "None" instead of the first class
  headline: (value: string, year: number) => string
}

export const MAP_INDICATORS: MapIndicator[] = [
  {
    id: 'electricity.low_carbon.share',
    name: 'Low-carbon power',
    ramp: 'clean',
    breaks: [20, 40, 60, 80],
    zeroIsNone: false,
    headline: (v, y) => `Low-carbon sources made ${v} of the world’s electricity in ${y}.`,
  },
  {
    id: 'electricity.solar.share',
    name: 'Solar power',
    ramp: 'clean',
    breaks: [2, 5, 10, 20],
    zeroIsNone: true,
    headline: (v, y) => `Solar made ${v} of the world’s electricity in ${y}.`,
  },
  {
    id: 'energy.per_capita',
    name: 'Energy per person',
    ramp: 'energy',
    breaks: [5000, 15000, 30000, 60000],
    zeroIsNone: false,
    headline: (v, y) => `The average person used ${v} of energy in ${y}.`,
  },
  {
    id: 'production.oil',
    name: 'Oil production',
    ramp: 'carbon',
    breaks: [50, 250, 1000, 3000],
    zeroIsNone: true,
    headline: (v, y) => `The world produced ${v} of oil in ${y}.`,
  },
  {
    id: 'emissions.electricity_intensity',
    name: 'Carbon intensity',
    ramp: 'carbon',
    breaks: [150, 300, 450, 600],
    zeroIsNone: false,
    headline: (v, y) => `Each kWh of the world’s electricity came with ${v} of CO₂e in ${y}.`,
  },
]

export function classIndex(value: number, breaks: number[]): number {
  const i = breaks.findIndex((b) => value < b)
  return i === -1 ? breaks.length : i
}

export function colorFor(value: number | null, ind: MapIndicator): string | null {
  if (value === null) return null
  if (ind.zeroIsNone && value === 0) return ZERO_COLOR
  return RAMPS[ind.ramp][classIndex(value, ind.breaks)]
}

// Colours that stand for a chosen place on Compare. Validated on the dark
// ground for all pairs (any line can cross any other): worst colour-blind
// ΔE 14.6, normal vision 22.0, all above 3:1 contrast.
export const PLACE_COLORS = ['#e24d8b', '#338ced', '#d28e05']

export const SUGGESTIONS: { label: string; codes: string[] }[] = [
  { label: 'Nigeria, Ghana, South Africa', codes: ['NGA', 'GHA', 'ZAF'] },
  { label: 'Germany, France, United Kingdom', codes: ['DEU', 'FRA', 'GBR'] },
  { label: 'China, India, United States', codes: ['CHN', 'IND', 'USA'] },
]

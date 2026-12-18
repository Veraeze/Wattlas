// A rounded top for a value axis that starts at zero, and the ticks to go with it.
export function niceScale(max: number, count = 4): { top: number; ticks: number[] } {
  if (!(max > 0)) return { top: 1, ticks: [0, 1] }
  const raw = max / count
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw)!
  const top = Math.ceil(max / step) * step
  const ticks: number[] = []
  for (let v = 0; v <= top + step / 2; v += step) ticks.push(Number(v.toPrecision(12)))
  return { top, ticks }
}

// Year ticks every 5, 10 or 20 years depending on the span.
export function yearTicks(first: number, last: number): number[] {
  const span = last - first
  const step = span > 60 ? 20 : span > 24 ? 10 : 5
  const ticks: number[] = []
  for (let y = Math.ceil(first / step) * step; y <= last; y += step) ticks.push(y)
  return ticks
}

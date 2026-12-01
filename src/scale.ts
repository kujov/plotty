/** Round tick values like 0, 20, 40 or 0, 2.5, 5 covering [min, max]. */
export function niceTicks(min: number, max: number, count = 5): number[] {
  if (min === max) {
    const d = min === 0 ? 1 : Math.abs(min) * 0.1
    min -= d
    max += d
  }
  const raw = (max - min) / Math.max(1, count)
  const mag = 10 ** Math.floor(Math.log10(raw))
  const norm = raw / mag
  const step = (norm > 5 ? 10 : norm > 2.5 ? 5 : norm > 2 ? 2.5 : norm > 1 ? 2 : 1) * mag
  const start = Math.floor(min / step + 1e-9)
  const end = Math.ceil(max / step - 1e-9)
  const ticks: number[] = []
  for (let i = start; i <= end; i++) ticks.push(Number((i * step).toPrecision(12)))
  return ticks
}

export function linear(d0: number, d1: number, r0: number, r1: number) {
  const k = d1 === d0 ? 0 : (r1 - r0) / (d1 - d0)
  return (v: number) => r0 + (v - d0) * k
}

export interface Band {
  step: number
  bandwidth: number
  /** Start of band `i`. */
  start: (i: number) => number
  /** Center of band `i`. */
  center: (i: number) => number
}

export function band(n: number, r0: number, r1: number, inner = 0.25, outer = 0.12): Band {
  const step = (r1 - r0) / Math.max(1, n - inner + outer * 2)
  const bandwidth = step * (1 - inner)
  const start = (i: number) => r0 + step * outer + i * step
  return { step, bandwidth, start, center: (i) => start(i) + bandwidth / 2 }
}

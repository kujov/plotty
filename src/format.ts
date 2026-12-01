import type { NumberFormat } from "./spec"

const cache = new Map<string, Intl.NumberFormat>()
function nf(key: string, opts: Intl.NumberFormatOptions) {
  let f = cache.get(key)
  if (!f) {
    f = new Intl.NumberFormat("en-US", opts)
    cache.set(key, f)
  }
  return f
}

/** Formatter for a value domain, so all ticks share one style. */
export function formatter(format: NumberFormat = "auto", maxAbs = 0): (v: number) => string {
  const big = maxAbs >= 10_000
  switch (format) {
    case "compact":
      return (v) => nf("compact", { notation: "compact", maximumFractionDigits: 1 }).format(v)
    case "percent":
      return (v) => nf("percent", { style: "percent", maximumFractionDigits: 1 }).format(v)
    case "currency":
      return big
        ? (v) => nf("cur-c", { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 1 }).format(v)
        : (v) => nf("cur", { style: "currency", currency: "USD", minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(v)
    case "number":
      return (v) => nf("num", { maximumFractionDigits: 2 }).format(v)
    default:
      return big
        ? (v) => nf("compact", { notation: "compact", maximumFractionDigits: 1 }).format(v)
        : (v) => nf("num", { maximumFractionDigits: 2 }).format(v)
  }
}

function rgb(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return null
  const h = m[1]!.length === 3 ? [...m[1]!].map((c) => c + c).join("") : m[1]!
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number]
}

const hex = (c: number[]) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`

/** Linear blend from `a` (t = 0) to `b` (t = 1). Non-hex colors return `b` past the midpoint, else `a`. */
export function mix(a: string, b: string, t: number): string {
  const ca = rgb(a)
  const cb = rgb(b)
  if (!ca || !cb) return t > 0.5 ? b : a
  return hex(ca.map((v, i) => v + (cb[i]! - v) * t))
}

/** Relative luminance, 0 for black to 1 for white. */
export function luminance(color: string): number | null {
  const c = rgb(color)
  if (!c) return null
  const [r, g, b] = c.map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}

/** Dark or light text, whichever reads better on `background`. */
export function textOn(background: string, dark: string, light: string): string {
  const l = luminance(background)
  return l === null || l > 0.4 ? dark : light
}

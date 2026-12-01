import { type ScaleName, type Step, step } from "./scales"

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

/** OKLCH to hex. L 0 to 1, C around 0 to 0.3, h in degrees. Out-of-gamut channels are clamped. */
export function oklch(L: number, C: number, h: number): string {
  const a = C * Math.cos((h * Math.PI) / 180)
  const b = C * Math.sin((h * Math.PI) / 180)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  const linear = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
  return hex(linear.map((c) => 255 * Math.min(1, Math.max(0, c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055))))
}

/** Stable small hash, for picking a color per name. */
export function hash(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return h >>> 0
}

/** A scale step as hex. */
export function scaleHex(name: ScaleName, n: Step, mode: "light" | "dark"): string {
  return oklch(...step(name, n, mode)).toUpperCase()
}

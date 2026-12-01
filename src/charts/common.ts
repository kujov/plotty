import type { Gradient, Node, Pattern, Scene } from "../scene"
import type { Curve } from "../spec"
import type { Theme } from "../theme"

/** Round coordinates for compact SVG paths. */
export const f = (v: number) => Math.round(v * 100) / 100

/** Rect path with per-corner radii [topLeft, topRight, bottomRight, bottomLeft]. */
export function roundRect(x: number, y: number, w: number, h: number, [tl, tr, br, bl]: number[]): string {
  const m = Math.min(w, h) / 2
  const c = (r = 0) => Math.max(0, Math.min(r, m))
  const [a, b, d, e] = [c(tl), c(tr), c(br), c(bl)]
  return (
    `M${f(x + a)},${f(y)}H${f(x + w - b)}Q${f(x + w)},${f(y)} ${f(x + w)},${f(y + b)}` +
    `V${f(y + h - d)}Q${f(x + w)},${f(y + h)} ${f(x + w - d)},${f(y + h)}` +
    `H${f(x + e)}Q${f(x)},${f(y + h)} ${f(x)},${f(y + h - e)}V${f(y + a)}Q${f(x)},${f(y)} ${f(x + a)},${f(y)}Z`
  )
}

export function scene(
  theme: Theme,
  width: number,
  height: number,
  nodes: Node[],
  gradients: Gradient[] = [],
  patterns: Pattern[] = [],
): Scene {
  return {
    width,
    height,
    background: theme.background,
    border: theme.border,
    radius: theme.cardRadius,
    font: theme.font,
    gradients,
    patterns,
    nodes,
  }
}

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

export type Pt = [number, number]

/** Monotone cubic tangents (Fritsch-Carlson), so smooth curves never overshoot the data. */
function tangents(pts: Pt[]): number[] {
  const n = pts.length
  const m = pts.slice(0, -1).map(([x, y], k) => (pts[k + 1]![1] - y) / (pts[k + 1]![0] - x || 1))
  const t = pts.map((_, k) => (k === 0 ? m[0]! : k === n - 1 ? m[n - 2]! : m[k - 1]! * m[k]! <= 0 ? 0 : (m[k - 1]! + m[k]!) / 2))
  for (let k = 0; k < n - 1; k++) {
    if (m[k] === 0) {
      t[k] = 0
      t[k + 1] = 0
      continue
    }
    const a = t[k]! / m[k]!
    const b = t[k + 1]! / m[k]!
    const s = a * a + b * b
    if (s > 9) {
      const tau = 3 / Math.sqrt(s)
      t[k] = tau * a * m[k]!
      t[k + 1] = tau * b * m[k]!
    }
  }
  return t
}

/** Path through points. Starts with M, or with L when `join` continues an existing path. */
export function curvePath(pts: Pt[], curve: Curve = "linear", join = false): string {
  if (!pts.length) return ""
  const [x0, y0] = pts[0]!
  let d = `${join ? "L" : "M"}${f(x0)},${f(y0)}`
  if (curve === "step") {
    for (let k = 1; k < pts.length; k++) d += `H${f((pts[k - 1]![0] + pts[k]![0]) / 2)}V${f(pts[k]![1])}H${f(pts[k]![0])}`
    return d
  }
  if (curve === "smooth" && pts.length > 2) {
    const t = tangents(pts)
    for (let k = 0; k < pts.length - 1; k++) {
      const [xa, ya] = pts[k]!
      const [xb, yb] = pts[k + 1]!
      const dx = (xb - xa) / 3
      d += `C${f(xa + dx)},${f(ya + t[k]! * dx)} ${f(xb - dx)},${f(yb - t[k + 1]! * dx)} ${f(xb)},${f(yb)}`
    }
    return d
  }
  for (const [x, y] of pts.slice(1)) d += `L${f(x)},${f(y)}`
  return d
}

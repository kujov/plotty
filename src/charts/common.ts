import type { Gradient, Node, Scene } from "../scene"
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

export function scene(theme: Theme, width: number, height: number, nodes: Node[], gradients: Gradient[] = []): Scene {
  return { width, height, background: theme.background, fontFamily: theme.fontFamily, gradients, nodes }
}

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

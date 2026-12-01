import { type FontName, measure } from "./text"

export type Role = "title" | "subtitle" | "legend" | "x-label" | "y-label" | "value-label" | "center-label" | "grid" | "baseline" | "mark"

interface Base {
  role?: Role
  /** Series name, used by lint to tie marks back to data. */
  series?: string
}

export type Node =
  | (Base & { kind: "rect"; x: number; y: number; w: number; h: number; fill: string; r?: number; stroke?: string; width?: number })
  | (Base & { kind: "line"; x1: number; y1: number; x2: number; y2: number; stroke: string; width: number; dash?: string })
  | (Base & { kind: "path"; d: string; fill?: string; stroke?: string; width?: number; opacity?: number; cap?: "round" | "butt" })
  | (Base & { kind: "circle"; cx: number; cy: number; r: number; fill: string; stroke?: string; width?: number; opacity?: number })
  | (Base & {
      kind: "text"
      x: number
      y: number
      text: string
      size: number
      fill: string
      weight?: number
      anchor?: "start" | "middle" | "end"
      baseline?: "alphabetic" | "middle" | "hanging"
      /** Degrees, around (x, y). */
      rotate?: number
      /** Overrides the scene font, e.g. mono labels in a sans chart. */
      font?: FontName
    })

export type TextNode = Extract<Node, { kind: "text" }>

export interface Gradient {
  id: string
  color: string
  from: number
  to: number
}

/** Diagonal hatch fill, referenced as url(#id). */
export interface Pattern {
  id: string
  color: string
}

export interface Scene {
  width: number
  height: number
  /** Card fill. */
  background: string
  /** Card outline. Empty string draws none. */
  border: string
  /** Card corner radius. */
  radius: number
  font: FontName
  gradients: Gradient[]
  patterns: Pattern[]
  nodes: Node[]
  /** Findings the chart knows about while laying out, e.g. cut-off frames. Lint reports them. */
  notes?: { message: string; fix?: string }[]
}

export type Point = [number, number]

/** The 4 corners of a text node's box, rotation applied. */
export function textCorners(t: TextNode, font: FontName): Point[] {
  const w = measure(t.text, t.size, t.weight, t.font ?? font)
  const h = t.size * 1.15
  const left = t.anchor === "middle" ? -w / 2 : t.anchor === "end" ? -w : 0
  const top = t.baseline === "middle" ? -h / 2 : t.baseline === "hanging" ? -t.size * 0.1 : -t.size * 0.9
  const a = ((t.rotate ?? 0) * Math.PI) / 180
  const cos = Math.cos(a)
  const sin = Math.sin(a)
  const pts: Point[] = [
    [left, top],
    [left + w, top],
    [left + w, top + h],
    [left, top + h],
  ]
  return pts.map(([px, py]) => [t.x + px * cos - py * sin, t.y + px * sin + py * cos])
}

/** Separating axis test for two convex quads. */
export function quadsOverlap(a: Point[], b: Point[], tolerance = 1): boolean {
  for (const poly of [a, b]) {
    for (let i = 0; i < 4; i++) {
      const p = poly[i]!
      const q = poly[(i + 1) % 4]!
      const nx = q[1] - p[1]
      const ny = p[0] - q[0]
      const len = Math.hypot(nx, ny) || 1
      const project = (pts: Point[]) => pts.map(([x, y]) => (x * nx + y * ny) / len)
      const pa = project(a)
      const pb = project(b)
      if (Math.max(...pa) - tolerance <= Math.min(...pb) || Math.max(...pb) - tolerance <= Math.min(...pa)) return false
    }
  }
  return true
}

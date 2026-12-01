import type { ChartSpec } from "./spec"

export interface Series {
  name: string
  values: (number | null)[]
}

export interface CategoryData {
  categories: string[]
  series: Series[]
}

export interface ScatterPoint {
  x: number
  y: number
  size: number | null
}

export interface ScatterSeries {
  name: string
  points: ScatterPoint[]
}

export function num(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v.replace(/[,_\s]/g, ""))
    return Number.isFinite(n) ? n : null
  }
  return null
}

export function yColumns(spec: ChartSpec): string[] {
  return Array.isArray(spec.y) ? spec.y : spec.y === undefined ? [] : [spec.y]
}

/** Rows to one value per category per series. Duplicate categories are summed. */
export function toCategoryData(spec: ChartSpec): CategoryData {
  const ys = yColumns(spec)
  const index = new Map<string, number>()
  const categories: string[] = []
  const catIndex = (row: Record<string, unknown>) => {
    const c = String(row[spec.x!] ?? "")
    let i = index.get(c)
    if (i === undefined) {
      i = categories.length
      index.set(c, i)
      categories.push(c)
    }
    return i
  }

  const bySeries = new Map<string, (number | null)[]>()
  const add = (name: string, i: number, v: number | null) => {
    let values = bySeries.get(name)
    if (!values) {
      values = []
      bySeries.set(name, values)
    }
    if (v === null) {
      values[i] ??= null
      return
    }
    values[i] = (values[i] ?? 0) + v
  }

  for (const row of spec.data ?? []) {
    const i = catIndex(row)
    if (spec.series) add(String(row[spec.series] ?? ""), i, num(row[ys[0]!]))
    else for (const y of ys) add(y, i, num(row[y]))
  }

  const series = [...bySeries].map(([name, values]) => ({
    name,
    values: categories.map((_, i) => values[i] ?? null),
  }))
  return { categories, series }
}

export function toScatterData(spec: ChartSpec): ScatterSeries[] {
  const ys = yColumns(spec)
  const out = new Map<string, ScatterPoint[]>()
  const push = (name: string, p: ScatterPoint) => {
    let pts = out.get(name)
    if (!pts) {
      pts = []
      out.set(name, pts)
    }
    pts.push(p)
  }
  for (const row of spec.data ?? []) {
    const x = num(row[spec.x!])
    if (x === null) continue
    const size = spec.size ? num(row[spec.size]) : null
    if (spec.series) {
      const y = num(row[ys[0]!])
      if (y !== null) push(String(row[spec.series] ?? ""), { x, y, size })
    } else {
      for (const col of ys) {
        const y = num(row[col])
        if (y !== null) push(col, { x, y, size })
      }
    }
  }
  return [...out].map(([name, points]) => ({ name, points }))
}

import { num } from "../data"
import { formatter } from "../format"
import { header, Paints } from "../layout"
import { linear, niceTicks } from "../scale"
import type { Node, Scene } from "../scene"
import type { ChartSpec } from "../spec"
import { typeface } from "../text"
import type { Theme } from "../theme"
import { clamp, f, scene } from "./common"

/** Linear-interpolated percentile of sorted values. */
export function percentile(sorted: number[], p: number): number {
  if (!sorted.length) return 0
  const i = (p / 100) * (sorted.length - 1)
  const lo = Math.floor(i)
  return sorted[lo]! + (sorted[Math.min(lo + 1, sorted.length - 1)]! - sorted[lo]!) * (i - lo)
}

/** Freedman-Diaconis bin count, clamped to something readable. */
function autoBins(sorted: number[]): number {
  const n = sorted.length
  const iqr = percentile(sorted, 75) - percentile(sorted, 25)
  const range = sorted[n - 1]! - sorted[0]!
  if (!iqr || !range) return clamp(Math.round(Math.sqrt(n)), 8, 40)
  return clamp(Math.ceil(range / ((2 * iqr) / Math.cbrt(n))), 8, 80)
}

/** Distribution of samples in `x`, with percentile lines. Series overlay as outlines. */
export function histogram(spec: ChartSpec, theme: Theme, width: number, height: number): Scene {
  const { measure } = typeface(theme.font)
  const nodes: Node[] = []
  const paints = new Paints(theme)
  const pad = theme.padding
  const fs = theme.fontSize

  const groups = new Map<string, number[]>()
  for (const r of spec.data ?? []) {
    const v = num(r[spec.x!])
    if (v === null) continue
    const key = spec.series ? String(r[spec.series] ?? "") : spec.x!
    let list = groups.get(key)
    if (!list) {
      list = []
      groups.set(key, list)
    }
    list.push(v)
  }
  const series = [...groups].map(([name, vs]) => ({ name, values: vs.sort((a, b) => a - b) }))
  const all = series.flatMap((s) => s.values).sort((a, b) => a - b)
  const lo = all[0] ?? 0
  const hi = all.at(-1) ?? 1

  const items = series.length > 1 ? series.map((s, i) => ({ name: s.name, paint: paints.series(i) })) : []
  const top = header(spec, theme, width, nodes, items)
  const fmt = formatter(spec.format, Math.max(Math.abs(lo), Math.abs(hi)))

  const bins = spec.bins ?? autoBins(series[0]?.values ?? all)
  const step = (hi - lo || 1) / bins
  const counts = series.map((s) => {
    const c = new Array<number>(bins).fill(0)
    for (const v of s.values) c[Math.min(bins - 1, Math.floor((v - lo) / step))]!++
    return c
  })
  const maxCount = Math.max(1, ...counts.flat())

  const percentiles = (spec.percentiles ?? [50, 95, 99]).filter((p) => p > 0 && p < 100)
  const primary = series[0]?.values ?? []
  // Tick-level precision: 254, not 254.33.
  const marks = percentiles.map((p) => {
    const v = percentile(primary, p)
    return { p, v: Math.abs(v) >= 10 ? Math.round(v) : Math.round(v * 10) / 10 }
  })

  const labelRow = fs + 8
  const plotTop = top + (marks.length ? labelRow * 2 + 4 : 6)
  const bottom = height - pad - fs - 12
  const yTicks = niceTicks(0, maxCount, clamp(Math.round((bottom - plotTop) / 56), 3, 6))
  const axisW = theme.yAxis === "none" ? 0 : Math.max(...yTicks.map((t) => measure(String(t), fs))) + 10
  const left = pad + (theme.yAxis === "left" ? axisW : 0)
  const right = width - pad - (theme.yAxis === "right" ? axisW : 0)
  const xTicks = niceTicks(lo, hi, clamp(Math.round((right - left) / 90), 2, 8)).filter((t) => t >= lo - step && t <= hi + step)
  const xs = linear(lo, hi, left, right)
  const ys = linear(0, yTicks.at(-1)!, bottom, plotTop)

  for (const t of yTicks) {
    const y = ys(t)
    if (t !== 0)
      nodes.push({ kind: "line", role: "grid", x1: left, x2: right, y1: y, y2: y, stroke: theme.grid, width: 1, dash: theme.gridDash })
    if (theme.yAxis === "none") continue
    const onRight = theme.yAxis === "right"
    nodes.push({
      kind: "text",
      role: "y-label",
      x: onRight ? right + 10 : left - 10,
      y,
      size: fs,
      fill: theme.muted,
      anchor: onRight ? "start" : "end",
      baseline: "middle",
      text: String(t),
    })
  }
  for (const t of xTicks) {
    nodes.push({
      kind: "text",
      role: "x-label",
      x: xs(t),
      y: bottom + 10,
      size: fs,
      fill: theme.muted,
      anchor: "middle",
      baseline: "hanging",
      text: fmt(t),
    })
  }

  const bw = (right - left) / bins
  counts.forEach((c, j) => {
    const paint = paints.series(j)
    if (j === 0) {
      c.forEach((n, i) => {
        if (!n) return
        const x = left + i * bw
        const y = ys(n)
        nodes.push({
          kind: "rect",
          role: "mark",
          series: series[j]!.name,
          x: x + 0.5,
          y,
          w: Math.max(0.5, bw - 1),
          h: bottom - y,
          fill: paint.fill,
          stroke: paint.stroke,
          width: paint.stroke ? 1 : 0,
        })
      })
      return
    }
    // Later series: a step outline over the first, so both stay readable.
    let d = `M${f(left)},${f(bottom)}`
    c.forEach((n, i) => {
      d += `V${f(ys(n))}H${f(left + (i + 1) * bw)}`
    })
    d += `V${f(bottom)}`
    nodes.push({ kind: "path", role: "mark", series: series[j]!.name, d, stroke: paint.color, width: 1.5, fill: "none", cap: "butt" })
  })
  nodes.push({ kind: "line", role: "baseline", x1: left, x2: right, y1: bottom, y2: bottom, stroke: theme.axis, width: 1 })

  // Percentile lines. Labels take the upper row, or the lower one when the upper is taken.
  const rowEnd = [-Infinity, -Infinity]
  for (const { p, v } of marks) {
    const x = xs(v)
    const text = `p${p} ${fmt(v)}`
    const w = measure(text, fs, 500)
    const row = x - w / 2 > rowEnd[0]! + 6 ? 0 : 1
    rowEnd[row] = x + w / 2
    const ly = plotTop - 6 - (1 - row) * labelRow
    nodes.push({ kind: "line", role: "grid", x1: x, x2: x, y1: ly + 4, y2: bottom, stroke: theme.foreground, width: 1, dash: "3 4" })
    nodes.push({ kind: "text", role: "value-label", x, y: ly, size: fs, weight: 500, fill: theme.foreground, anchor: "middle", text })
  }

  return scene(theme, width, height, nodes, [], paints.patterns)
}

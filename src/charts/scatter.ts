import { toScatterData } from "../data"
import { formatter } from "../format"
import { header, Paints } from "../layout"
import { linear, niceTicks } from "../scale"
import type { Node, Scene } from "../scene"
import type { ChartSpec } from "../spec"
import { typeface } from "../text"
import type { Theme } from "../theme"
import { clamp, scene } from "./common"

export function scatter(spec: ChartSpec, theme: Theme, width: number, height: number): Scene {
  const { measure } = typeface(theme.font)
  const nodes: Node[] = []
  const paints = new Paints(theme)
  const pad = theme.padding
  const fs = theme.fontSize
  const series = toScatterData(spec)
  const points = series.flatMap((s) => s.points)

  const items =
    spec.legend !== false && (series.length > 1 || spec.series) ? series.map((s, i) => ({ name: s.name, paint: paints.series(i) })) : []
  const plotTop = header(spec, theme, width, nodes, items) + 6

  // 4% headroom so edge points and bubbles stay inside the plot.
  const extent = (vs: number[]): [number, number] => {
    if (!vs.length) return [0, 1]
    const [lo, hi] = [Math.min(...vs), Math.max(...vs)]
    const pad = (hi - lo || Math.abs(hi) || 1) * 0.04
    return [lo >= 0 && lo - pad < 0 ? 0 : lo - pad, hi + pad]
  }
  const [xlo, xhi] = extent(points.map((p) => p.x))
  let [ylo, yhi] = extent(points.map((p) => p.y))
  const ruleValues = (spec.rules ?? []).map((r) => (r.y === "mean" ? points.reduce((a, p) => a + p.y, 0) / (points.length || 1) : r.y))
  for (const v of ruleValues) [ylo, yhi] = [Math.min(ylo, v), Math.max(yhi, v)]
  const yFmt = formatter(spec.format, Math.max(Math.abs(ylo), Math.abs(yhi)))
  const xFmt = formatter(spec.xFormat, Math.max(Math.abs(xlo), Math.abs(xhi)))

  const bottom = height - pad - fs - 12
  const yTicks = niceTicks(ylo, yhi, clamp(Math.round((bottom - plotTop) / 56), 3, 7))
  const yLabels = yTicks.map(yFmt)
  const axisW = theme.yAxis === "none" ? 0 : Math.max(...yLabels.map((t) => measure(t, fs))) + 10
  const left = pad + (theme.yAxis === "left" ? axisW : 0)
  let right = width - pad - (theme.yAxis === "right" ? axisW : 0)
  let xTicks = niceTicks(xlo, xhi, clamp(Math.round((right - left) / 90), 2, 8))
  // Keep the last x label inside the canvas when nothing sits to its right.
  if (theme.yAxis !== "right") right -= Math.max(0, measure(xFmt(xTicks.at(-1)!), fs) / 2 - pad + 4)
  xTicks = niceTicks(xlo, xhi, clamp(Math.round((right - left) / 90), 2, 8))
  const xs = linear(xTicks[0]!, xTicks.at(-1)!, left, right)
  const ys = linear(yTicks[0]!, yTicks.at(-1)!, bottom, plotTop)

  yTicks.forEach((t, i) => {
    const y = ys(t)
    nodes.push({
      kind: "line",
      role: i === 0 ? "baseline" : "grid",
      x1: left,
      x2: right,
      y1: y,
      y2: y,
      stroke: i === 0 ? theme.axis : theme.grid,
      width: 1,
      dash: i === 0 ? "" : theme.gridDash,
    })
    if (theme.yAxis === "none") return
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
      text: yLabels[i]!,
    })
  })
  xTicks.forEach((t, i) => {
    const x = xs(t)
    if (i > 0)
      nodes.push({ kind: "line", role: "grid", x1: x, x2: x, y1: plotTop, y2: bottom, stroke: theme.grid, width: 1, dash: theme.gridDash })
    nodes.push({
      kind: "text",
      role: "x-label",
      x,
      y: bottom + 10,
      size: fs,
      fill: theme.muted,
      anchor: "middle",
      baseline: "hanging",
      text: xFmt(t),
    })
  })

  const sizes = points.map((p) => p.size).filter((s): s is number => s !== null && s >= 0)
  const smax = sizes.length ? Math.max(...sizes) : 0
  const radius = (s: number | null) => (s === null || smax === 0 ? 4.5 : 3 + Math.sqrt(Math.max(0, s) / smax) * 15)
  const dense = points.length > 200

  series.forEach((s, j) => {
    const { color } = paints.series(j)
    const hot = spec.highlight !== undefined && s.name === spec.highlight
    for (const p of s.points) {
      if (hot) {
        // Highlighted series: larger points with a soft halo, so a single point still reads.
        const r = radius(p.size) * 1.4
        nodes.push({ kind: "circle", cx: xs(p.x), cy: ys(p.y), r: r + 6, fill: color, opacity: 0.2 })
        nodes.push({
          kind: "circle",
          role: "mark",
          series: s.name,
          cx: xs(p.x),
          cy: ys(p.y),
          r,
          fill: color,
          stroke: theme.background,
          width: 1.5,
        })
        continue
      }
      nodes.push({
        kind: "circle",
        role: "mark",
        series: s.name,
        cx: xs(p.x),
        cy: ys(p.y),
        r: dense ? 2.5 : radius(p.size),
        fill: color,
        opacity: dense ? 0.6 : spec.size ? 0.55 : 0.85,
        stroke: spec.size ? color : theme.background,
        width: dense ? 0 : 1,
      })
    }
  })

  ;(spec.rules ?? []).forEach((r, i) => {
    const v = ruleValues[i]!
    const y = ys(v)
    const name = r.label ?? (r.y === "mean" ? "Avg" : "")
    nodes.push({ kind: "line", role: "grid", x1: left, x2: right, y1: y, y2: y, stroke: theme.foreground, width: 1, dash: "3 4" })
    nodes.push({
      kind: "text",
      role: "value-label",
      x: right - 4,
      y: y - 6,
      size: fs,
      weight: 500,
      fill: theme.foreground,
      anchor: "end",
      text: name ? `${name} ${yFmt(v)}` : yFmt(v),
    })
  })
  return scene(theme, width, height, nodes, [], paints.patterns)
}

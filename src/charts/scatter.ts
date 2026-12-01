import { toScatterData } from "../data"
import { formatter } from "../format"
import { colorAt, header, legend } from "../layout"
import { linear, niceTicks } from "../scale"
import type { Node, Scene } from "../scene"
import type { ChartSpec } from "../spec"
import { measure } from "../text"
import type { Theme } from "../theme"
import { clamp, scene } from "./common"

export function scatter(spec: ChartSpec, theme: Theme, width: number, height: number): Scene {
  const nodes: Node[] = []
  const pad = theme.padding
  const fs = theme.fontSize
  const series = toScatterData(spec)
  const points = series.flatMap((s) => s.points)

  let top = header(spec, theme, width, nodes)
  if (series.length > 1 || spec.series) {
    const items = series.map((s, i) => ({ name: s.name, color: colorAt(theme, i) }))
    top += legend(items, theme, pad, top, width - pad * 2, nodes) + 8
  }
  const plotTop = top + 6

  // 4% headroom so edge points and bubbles stay inside the plot.
  const extent = (vs: number[]): [number, number] => {
    if (!vs.length) return [0, 1]
    const [lo, hi] = [Math.min(...vs), Math.max(...vs)]
    const pad = (hi - lo || Math.abs(hi) || 1) * 0.04
    return [lo >= 0 && lo - pad < 0 ? 0 : lo - pad, hi + pad]
  }
  const [xlo, xhi] = extent(points.map((p) => p.x))
  const [ylo, yhi] = extent(points.map((p) => p.y))
  const yFmt = formatter(spec.format, Math.max(Math.abs(ylo), Math.abs(yhi)))
  const xFmt = formatter(spec.xFormat, Math.max(Math.abs(xlo), Math.abs(xhi)))

  const bottom = height - pad - fs - 12
  const yTicks = niceTicks(ylo, yhi, clamp(Math.round((bottom - plotTop) / 56), 3, 8))
  const yLabels = yTicks.map(yFmt)
  const left = pad + Math.max(...yLabels.map((t) => measure(t, fs))) + 10
  let right = width - pad
  let xTicks = niceTicks(xlo, xhi, clamp(Math.round((right - left) / 90), 2, 8))
  // Keep the last x label inside the canvas.
  right -= Math.max(0, measure(xFmt(xTicks.at(-1)!), fs) / 2 - pad + 4)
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
    })
    nodes.push({
      kind: "text",
      role: "y-label",
      x: left - 10,
      y,
      size: fs,
      fill: theme.muted,
      anchor: "end",
      baseline: "middle",
      text: yLabels[i]!,
    })
  })
  xTicks.forEach((t, i) => {
    const x = xs(t)
    if (i > 0) nodes.push({ kind: "line", role: "grid", x1: x, x2: x, y1: plotTop, y2: bottom, stroke: theme.grid, width: 1 })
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
    const color = colorAt(theme, j)
    for (const p of s.points) {
      nodes.push({
        kind: "circle",
        role: "mark",
        series: s.name,
        cx: xs(p.x),
        cy: ys(p.y),
        r: dense ? 3 : radius(p.size),
        fill: color,
        opacity: dense || spec.size ? 0.6 : 0.8,
        stroke: theme.background,
        width: dense ? 0 : 1,
      })
    }
  })
  return scene(theme, width, height, nodes)
}

import { toCategoryData } from "../data"
import { formatter } from "../format"
import { colorAt, header, type LegendItem, legend, legendColumn } from "../layout"
import type { Node, Scene } from "../scene"
import type { ChartSpec } from "../spec"
import { measure } from "../text"
import type { Theme } from "../theme"
import { f, scene } from "./common"

function arc(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number): string {
  a1 = Math.min(a1, a0 + Math.PI * 2 - 1e-4)
  const p = (r: number, a: number) => `${f(cx + r * Math.sin(a))},${f(cy - r * Math.cos(a))}`
  const large = a1 - a0 > Math.PI ? 1 : 0
  if (r0 <= 0) return `M${f(cx)},${f(cy)}L${p(r1, a0)}A${f(r1)},${f(r1)} 0 ${large} 1 ${p(r1, a1)}Z`
  return `M${p(r1, a0)}A${f(r1)},${f(r1)} 0 ${large} 1 ${p(r1, a1)}L${p(r0, a1)}A${f(r0)},${f(r0)} 0 ${large} 0 ${p(r0, a0)}Z`
}

/** donut and pie. */
export function radial(spec: ChartSpec, theme: Theme, width: number, height: number): Scene {
  const nodes: Node[] = []
  const pad = theme.padding
  const fs = theme.fontSize
  const { categories, series } = toCategoryData(spec)
  const values = (series[0]?.values ?? []).map((v) => Math.max(0, v ?? 0))
  const total = values.reduce((a, b) => a + b, 0)
  const fmt = formatter(spec.format, total)
  const pct = (v: number) => (total ? `${((v / total) * 100).toFixed(v / total < 0.1 ? 1 : 0)}%` : "0%")

  const top = header(spec, theme, width, nodes)
  const items: LegendItem[] = categories.map((c, i) => ({ name: c, color: colorAt(theme, i), note: pct(values[i]!) }))

  // Legend to the right on wide canvases, below on tall ones.
  const side = width >= (height - top) * 1.25
  let cx: number
  let cy: number
  let r: number
  if (side) {
    const legendW = Math.min(240, Math.max(...items.map((it) => measure(it.name, fs) + measure(it.note!, fs))) + 40)
    const gap = 48
    r = Math.min(width - pad * 2 - gap - legendW, height - top - pad) / 2
    // Center donut and legend as one group.
    const startX = (width - (r * 2 + gap + legendW)) / 2
    cx = startX + r
    cy = top + (height - top - pad) / 2
    const legendH = items.length * (fs + 12)
    legendColumn(items, theme, startX + r * 2 + gap, cy - legendH / 2, legendW, nodes)
  } else {
    const probe: Node[] = []
    const legendH = legend(items, theme, pad, 0, width - pad * 2, probe)
    r = Math.min(width - pad * 2, height - top - pad * 2 - legendH) / 2
    cx = width / 2
    cy = top + r
    legend(items, theme, pad, top + r * 2 + pad, width - pad * 2, nodes)
  }

  const hole = spec.type === "donut" ? r * 0.62 : 0
  let a = 0
  values.forEach((v, i) => {
    if (v <= 0 || total === 0) return
    const sweep = (v / total) * Math.PI * 2
    nodes.push({
      kind: "path",
      role: "mark",
      series: categories[i],
      d: arc(cx, cy, hole, r, a, a + sweep),
      fill: colorAt(theme, i),
      stroke: theme.background,
      width: values.filter((x) => x > 0).length > 1 ? 2 : 0,
    })
    a += sweep
  })

  if (hole > 0) {
    const size = Math.round(Math.min(theme.titleSize * 1.6, hole * 0.42))
    nodes.push({
      kind: "text",
      role: "center-label",
      x: cx,
      y: cy - 2,
      size,
      weight: 600,
      fill: theme.foreground,
      anchor: "middle",
      baseline: "alphabetic",
      text: fmt(total),
    })
    nodes.push({
      kind: "text",
      role: "center-label",
      x: cx,
      y: cy + 6,
      size: fs,
      fill: theme.muted,
      anchor: "middle",
      baseline: "hanging",
      text: "Total",
    })
  }
  return scene(theme, width, height, nodes)
}

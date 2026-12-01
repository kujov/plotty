import { toCategoryData } from "../data"
import { formatter } from "../format"
import { colorAt, header, legendTable } from "../layout"
import type { Node, Scene } from "../scene"
import type { ChartSpec } from "../spec"
import type { Theme } from "../theme"
import { f, scene } from "./common"

const point = (cx: number, cy: number, r: number, a: number) => `${f(cx + r * Math.sin(a))},${f(cy - r * Math.cos(a))}`

/** Centerline arc, for stroked donut segments. Angles from 12 o'clock, clockwise. */
function arcLine(cx: number, cy: number, r: number, a0: number, a1: number): string {
  a1 = Math.min(a1, a0 + Math.PI * 2 - 1e-4)
  return `M${point(cx, cy, r, a0)}A${f(r)},${f(r)} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${point(cx, cy, r, a1)}`
}

function wedge(cx: number, cy: number, r: number, a0: number, a1: number): string {
  a1 = Math.min(a1, a0 + Math.PI * 2 - 1e-4)
  return `M${f(cx)},${f(cy)}L${point(cx, cy, r, a0)}A${f(r)},${f(r)} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${point(cx, cy, r, a1)}Z`
}

/** donut and pie, with a table legend. */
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
  const rows = categories.map((c, i) => ({
    item: { name: c, paint: { fill: colorAt(theme, i), color: colorAt(theme, i) } },
    value: fmt(values[i]!),
    share: pct(values[i]!),
  }))

  // Table to the right on wide canvases, below on tall ones.
  const rowH = fs + 1 + 16
  const side = width >= (height - top) * 1.3
  let cx: number
  let cy: number
  let r: number
  if (side) {
    const tableW = Math.min(300, (width - pad * 2) * 0.48)
    const gap = 40
    r = Math.min(width - pad * 2 - gap - tableW, height - top - pad) / 2
    const startX = pad + Math.max(0, (width - pad * 2 - (r * 2 + gap + tableW)) / 2)
    cx = startX + r
    cy = top + (height - top - pad) / 2
    legendTable(rows, theme, startX + r * 2 + gap, cy - (rows.length * rowH) / 2, tableW, nodes)
  } else {
    const tableH = rows.length * rowH
    r = Math.min(width - pad * 2, height - top - pad * 2 - tableH - 16) / 2
    cx = width / 2
    cy = top + r
    legendTable(rows, theme, pad, top + r * 2 + 24, width - pad * 2, nodes)
  }

  const live = values.filter((v) => v > 0).length
  if (spec.type === "donut") {
    const thick = Math.max(8, r * 0.17)
    const mid = r - thick / 2
    // Rounded ends need room: the gap covers the cap overhang on both sides.
    const gapA = live > 1 ? (thick + 4) / mid : 0
    let a = 0
    values.forEach((v, i) => {
      if (v <= 0 || total === 0) return
      const sweep = (v / total) * Math.PI * 2
      const a0 = a + gapA / 2
      const a1 = a + sweep - gapA / 2
      a += sweep
      if (a1 <= a0) {
        nodes.push({
          kind: "circle",
          role: "mark",
          series: categories[i],
          ...pos(cx, cy, mid, a - sweep / 2),
          r: thick / 2,
          fill: colorAt(theme, i),
        })
        return
      }
      nodes.push({
        kind: "path",
        role: "mark",
        series: categories[i],
        d: arcLine(cx, cy, mid, a0, a1),
        stroke: colorAt(theme, i),
        width: thick,
        cap: theme.radius === 0 ? "butt" : "round",
      })
    })
    const size = Math.round(Math.min(theme.kpiSize, (r - thick) * 0.42))
    const label = spec.kpi?.label ?? "Total"
    nodes.push({
      kind: "text",
      role: "center-label",
      x: cx,
      y: cy - size * 0.55,
      size: fs + 1,
      fill: theme.muted,
      anchor: "middle",
      text: label,
    })
    nodes.push({
      kind: "text",
      role: "center-label",
      x: cx,
      y: cy + size * 0.55,
      size,
      weight: 500,
      fill: theme.foreground,
      anchor: "middle",
      text: fmt(total),
    })
  } else {
    let a = 0
    values.forEach((v, i) => {
      if (v <= 0 || total === 0) return
      const sweep = (v / total) * Math.PI * 2
      nodes.push({
        kind: "path",
        role: "mark",
        series: categories[i],
        d: wedge(cx, cy, r, a, a + sweep),
        fill: colorAt(theme, i),
        stroke: theme.background,
        width: live > 1 ? 2 : 0,
      })
      a += sweep
    })
  }
  return scene(theme, width, height, nodes)
}

const pos = (cx: number, cy: number, r: number, a: number) => ({ cx: cx + r * Math.sin(a), cy: cy - r * Math.cos(a) })

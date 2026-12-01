import type { Node, Pattern } from "./scene"
import type { ChartSpec } from "./spec"
import { typeface } from "./text"
import type { Theme } from "./theme"

export const colorAt = (theme: Theme, i: number) => theme.palette[i % theme.palette.length]!

export interface Paint {
  /** Solid color or url(#pattern). */
  fill: string
  /** Outline for hatched fills. */
  stroke?: string
  /** The series color itself, for lines and labels. */
  color: string
}

/** Series fills. With `hatch` on, every series after the first is hatched and outlined. */
export class Paints {
  readonly patterns: Pattern[] = []
  constructor(private theme: Theme) {}

  series(i: number): Paint {
    const color = colorAt(this.theme, i)
    if (!this.theme.hatch || i === 0) return { fill: color, color }
    const id = `pl-hatch-${i}`
    if (!this.patterns.some((p) => p.id === id)) this.patterns.push({ id, color })
    return { fill: `url(#${id})`, stroke: color, color }
  }
}

export interface LegendItem {
  name: string
  paint: Paint
  /** Extra muted text after the name, e.g. a percentage. */
  note?: string
}

/** Eyebrow, title, subtitle, legend and KPI. Returns the y where the plot can start. */
export function header(spec: ChartSpec, theme: Theme, width: number, nodes: Node[], items: LegendItem[] = []): number {
  const { truncate } = typeface(theme.font)
  const pad = theme.padding
  const maxW = width - pad * 2
  const big = theme.titleSize >= 22
  const markW = theme.titleMark ? 12 : 0
  const x = pad + markW
  let y = pad

  if (spec.eyebrow) {
    const size = big ? theme.titleSize : theme.fontSize
    y += size * 0.9
    nodes.push({
      kind: "text",
      role: "subtitle",
      x,
      y,
      size,
      weight: big ? theme.titleWeight : 500,
      fill: theme.muted,
      text: truncate(spec.eyebrow, size, maxW - markW, big ? theme.titleWeight : 500),
    })
    y += size * (big ? 0.45 : 0.75)
  }
  if (spec.title) {
    const top = y
    y += theme.titleSize * 0.9
    nodes.push({
      kind: "text",
      role: "title",
      x,
      y,
      size: theme.titleSize,
      weight: theme.titleWeight,
      fill: theme.foreground,
      text: truncate(spec.title, theme.titleSize, maxW - markW, theme.titleWeight),
    })
    if (theme.titleMark) nodes.push({ kind: "rect", x: pad, y: top - 1, w: 2, h: theme.titleSize * 1.15, fill: theme.titleMark })
    y += theme.titleSize * 0.3
  }
  if (spec.subtitle) {
    const size = theme.fontSize + 1
    y += size * 1.3
    nodes.push({ kind: "text", role: "subtitle", x, y, size, fill: theme.muted, text: truncate(spec.subtitle, size, maxW - markW) })
    y += size * 0.3
  }
  if (spec.eyebrow || spec.title || spec.subtitle) y += big ? 24 : 18

  if (spec.kpi) y = kpi(spec, theme, x, y, nodes) + 18
  if (items.length) y += legend(items, theme, x, y, maxW - markW, nodes) + 10
  return y
}

function kpi(spec: ChartSpec, theme: Theme, x: number, y: number, nodes: Node[]): number {
  const { measure } = typeface(theme.font)
  const k = spec.kpi!
  const fs = theme.fontSize
  if (k.label) {
    y += fs
    nodes.push({ kind: "text", role: "subtitle", x, y, size: fs + 1, fill: theme.muted, text: k.label })
    y += 6
  }
  const value = String(k.value)
  y += theme.kpiSize * 0.85
  nodes.push({ kind: "text", role: "title", x, y, size: theme.kpiSize, weight: 500, fill: theme.foreground, text: value })
  let cx = x + measure(value, theme.kpiSize, 500) + 6
  if (k.unit) {
    const size = Math.round(theme.kpiSize * 0.42)
    nodes.push({ kind: "text", role: "subtitle", x: cx, y, size, fill: theme.muted, text: k.unit })
    cx += measure(k.unit, size) + 12
  } else cx += 6
  if (k.delta) {
    const down = k.delta.trim().startsWith("-") || k.delta.trim().startsWith("−")
    const up = k.delta.trim().startsWith("+")
    const good = up || down ? down === !!k.lowerIsBetter : undefined
    const color = good === undefined ? theme.muted : good ? theme.positive : theme.negative
    const text = `${down ? "↘" : up ? "↗" : "→"} ${k.delta.trim()}`
    nodes.push({ kind: "text", role: "subtitle", x: cx, y: y - theme.kpiSize * 0.08, size: fs + 1, weight: 500, fill: color, text })
  }
  if (k.caption) {
    y += fs + 10
    nodes.push({ kind: "text", role: "subtitle", x, y, size: fs + 1, fill: theme.muted, text: k.caption })
  }
  return y
}

function swatch(theme: Theme, item: LegendItem, x: number, cy: number): Node {
  if (theme.radius === 0) {
    return {
      kind: "rect",
      role: "legend",
      x,
      y: cy - 4,
      w: 8,
      h: 8,
      fill: item.paint.fill,
      stroke: item.paint.stroke,
      width: 1,
      series: item.name,
    }
  }
  return { kind: "circle", role: "legend", cx: x + 4, cy, r: 4, fill: item.paint.color, series: item.name }
}

/** Wrapping row legend. Returns its height. */
export function legend(items: LegendItem[], theme: Theme, x: number, y: number, maxWidth: number, nodes: Node[]): number {
  const { measure, truncate } = typeface(theme.font)
  const size = theme.fontSize
  const gap = 18
  const lineH = size + 10
  let cx = x
  let cy = y + size / 2
  for (const item of items) {
    const name = truncate(item.name, size, maxWidth * 0.6)
    const w = 14 + measure(name, size) + (item.note ? 6 + measure(item.note, size) : 0)
    if (cx > x && cx + w > x + maxWidth) {
      cx = x
      cy += lineH
    }
    nodes.push(swatch(theme, item, cx, cy))
    nodes.push({ kind: "text", role: "legend", x: cx + 14, y: cy, size, fill: theme.foreground, baseline: "middle", text: name })
    if (item.note) {
      nodes.push({
        kind: "text",
        role: "legend",
        x: cx + 20 + measure(name, size),
        y: cy,
        size,
        fill: theme.muted,
        baseline: "middle",
        text: item.note,
      })
    }
    cx += w + gap
  }
  return cy - y + size / 2 + 4
}

/** Table legend: swatch, name, value, share. One row per item. Returns its height. */
export function legendTable(
  rows: { item: LegendItem; value: string; share: string }[],
  theme: Theme,
  x: number,
  y: number,
  width: number,
  nodes: Node[],
): number {
  const { measure, truncate } = typeface(theme.font)
  const size = theme.fontSize + 1
  const lineH = size + 16
  const shareW = Math.max(...rows.map((r) => measure(r.share, size, 600)))
  const valueW = Math.max(...rows.map((r) => measure(r.value, size)))
  rows.forEach((row, i) => {
    const cy = y + i * lineH + lineH / 2
    nodes.push(swatch(theme, row.item, x, cy))
    nodes.push({
      kind: "text",
      role: "legend",
      x: x + 16,
      y: cy,
      size,
      fill: theme.foreground,
      baseline: "middle",
      text: truncate(row.item.name, size, width - 16 - shareW - valueW - 40),
    })
    nodes.push({
      kind: "text",
      role: "legend",
      x: x + width - shareW - 20,
      y: cy,
      size,
      fill: theme.muted,
      baseline: "middle",
      anchor: "end",
      text: row.value,
    })
    nodes.push({
      kind: "text",
      role: "legend",
      x: x + width,
      y: cy,
      size,
      weight: 600,
      fill: theme.foreground,
      baseline: "middle",
      anchor: "end",
      text: row.share,
    })
  })
  return rows.length * lineH
}

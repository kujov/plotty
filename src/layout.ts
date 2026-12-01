import type { Node } from "./scene"
import type { ChartSpec } from "./spec"
import { measure, truncate } from "./text"
import type { Theme } from "./theme"

/** Title and subtitle, left-aligned. Returns the y where content can start. */
export function header(spec: ChartSpec, theme: Theme, width: number, nodes: Node[]): number {
  const pad = theme.padding
  const maxW = width - pad * 2
  let y = pad
  if (spec.title) {
    y += theme.titleSize * 0.9
    nodes.push({
      kind: "text",
      role: "title",
      x: pad,
      y,
      size: theme.titleSize,
      weight: 600,
      fill: theme.foreground,
      text: truncate(spec.title, theme.titleSize, maxW, 600),
    })
    y += theme.titleSize * 0.35
  }
  if (spec.subtitle) {
    const size = theme.fontSize + 1
    y += size * 1.15
    nodes.push({ kind: "text", role: "subtitle", x: pad, y, size, fill: theme.muted, text: truncate(spec.subtitle, size, maxW) })
    y += size * 0.35
  }
  return spec.title || spec.subtitle ? y + 18 : y
}

export interface LegendItem {
  name: string
  color: string
  /** Extra muted text after the name, e.g. a percentage. */
  note?: string
}

/** Wrapping row legend with rounded swatches. Returns its height. */
export function legend(items: LegendItem[], theme: Theme, x: number, y: number, maxWidth: number, nodes: Node[]): number {
  if (items.length === 0) return 0
  const size = theme.fontSize
  const sw = 10
  const gap = 18
  const lineH = size + 10
  let cx = x
  let cy = y
  for (const item of items) {
    const name = truncate(item.name, size, maxWidth * 0.6)
    const w = sw + 6 + measure(name, size) + (item.note ? 5 + measure(item.note, size) : 0)
    if (cx > x && cx + w > x + maxWidth) {
      cx = x
      cy += lineH
    }
    nodes.push({
      kind: "rect",
      role: "legend",
      x: cx,
      y: cy,
      w: sw,
      h: sw,
      r: Math.min(3, theme.radius),
      fill: item.color,
      series: item.name,
    })
    nodes.push({
      kind: "text",
      role: "legend",
      x: cx + sw + 6,
      y: cy + sw / 2,
      size,
      fill: theme.foreground,
      baseline: "middle",
      text: name,
    })
    if (item.note) {
      nodes.push({
        kind: "text",
        role: "legend",
        x: cx + sw + 6 + measure(name, size) + 5,
        y: cy + sw / 2,
        size,
        fill: theme.muted,
        baseline: "middle",
        text: item.note,
      })
    }
    cx += w + gap
  }
  return cy - y + lineH
}

/** Vertical legend list, one item per row. Returns its height. */
export function legendColumn(items: LegendItem[], theme: Theme, x: number, y: number, maxWidth: number, nodes: Node[]): number {
  const size = theme.fontSize
  const lineH = size + 12
  items.forEach((item, i) => {
    const cy = y + i * lineH
    nodes.push({ kind: "rect", role: "legend", x, y: cy, w: 10, h: 10, r: Math.min(3, theme.radius), fill: item.color, series: item.name })
    const noteW = item.note ? measure(item.note, size) + 8 : 0
    nodes.push({
      kind: "text",
      role: "legend",
      x: x + 16,
      y: cy + 5,
      size,
      fill: theme.foreground,
      baseline: "middle",
      text: truncate(item.name, size, maxWidth - 16 - noteW),
    })
    if (item.note) {
      nodes.push({
        kind: "text",
        role: "legend",
        x: x + maxWidth,
        y: cy + 5,
        size,
        fill: theme.muted,
        baseline: "middle",
        anchor: "end",
        text: item.note,
      })
    }
  })
  return items.length * lineH
}

export const colorAt = (theme: Theme, i: number) => theme.palette[i % theme.palette.length]!

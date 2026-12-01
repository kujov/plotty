import { textOn } from "../color"
import { num, yColumns } from "../data"
import { formatter } from "../format"
import { colorAt, header, Paints } from "../layout"
import { linear, niceTicks } from "../scale"
import type { Node, Scene } from "../scene"
import type { ChartSpec } from "../spec"
import { typeface } from "../text"
import type { Theme } from "../theme"
import { clamp, roundRect, scene } from "./common"

/** Trace waterfall: one row per span, in data order, on a shared time axis. */
export function timeline(spec: ChartSpec, theme: Theme, width: number, fixedHeight?: number): Scene {
  const { measure, truncate } = typeface(theme.font)
  const nodes: Node[] = []
  const paints = new Paints(theme)
  const pad = theme.padding
  const fs = theme.fontSize
  const [startCol, endCol] = yColumns(spec) as [string, string]

  const spans = (spec.data ?? [])
    .map((r) => ({
      name: String(r[spec.x!] ?? ""),
      start: num(r[startCol]),
      end: num(r[endCol]),
      group: spec.series ? String(r[spec.series] ?? "") : "",
    }))
    .filter((s): s is { name: string; start: number; end: number; group: string } => s.start !== null && s.end !== null)

  const groups = [...new Set(spans.map((s) => s.group))]
  const items = spec.series ? groups.map((g, i) => ({ name: g, paint: paints.series(i) })) : []
  const top = header(spec, theme, width, nodes, items)

  const t0 = Math.min(...spans.map((s) => s.start))
  const t1 = Math.max(...spans.map((s) => s.end))
  const fmt = formatter(spec.format, Math.max(Math.abs(t0), Math.abs(t1)))

  const labels = spans.map((s) => truncate(s.name, fs, width * 0.26))
  const left = pad + Math.max(...labels.map((l) => measure(l, fs))) + 16
  const right = width - pad
  const axisTop = top + fs
  const plotTop = axisTop + 12
  const rowH = fs + 14
  const height = fixedHeight ?? Math.ceil(plotTop + spans.length * rowH + pad)
  const rh = (height - pad - plotTop) / Math.max(1, spans.length)

  const ticks = niceTicks(t0, t1, clamp(Math.round((right - left) / 100), 2, 8))
  const xs = linear(ticks[0]!, ticks.at(-1)!, left, right)
  for (const t of ticks) {
    const x = xs(t)
    nodes.push({
      kind: "line",
      role: "grid",
      x1: x,
      x2: x,
      y1: plotTop,
      y2: height - pad,
      stroke: theme.grid,
      width: 1,
      dash: theme.gridDash,
    })
    nodes.push({ kind: "text", role: "x-label", x, y: axisTop, size: fs, fill: theme.muted, anchor: "middle", text: fmt(t) })
  }

  spans.forEach((s, i) => {
    const cy = plotTop + rh * (i + 0.5)
    const bh = clamp(rh - 8, 6, 18)
    nodes.push({
      kind: "text",
      role: "y-label",
      x: left - 16,
      y: cy,
      size: fs,
      fill: theme.foreground,
      anchor: "end",
      baseline: "middle",
      text: labels[i]!,
    })
    const x0 = xs(s.start)
    const w = Math.max(2, xs(s.end) - x0)
    const paint = spec.series ? paints.series(groups.indexOf(s.group)) : { fill: colorAt(theme, 0), color: colorAt(theme, 0) }
    const r = Math.min(theme.radius, bh / 2)
    nodes.push({
      kind: "path",
      role: "mark",
      series: spec.series ? s.group : undefined,
      d: roundRect(x0, cy - bh / 2, w, bh, [r, r, r, r]),
      fill: paint.fill,
      ...(paint.stroke && { stroke: paint.stroke, width: 1 }),
    })

    // Duration: after the bar, inside it near the right edge, or before it.
    const text = fmt(s.end - s.start)
    const tw = measure(text, fs)
    if (x0 + w + 6 + tw <= right) {
      nodes.push({ kind: "text", role: "value-label", x: x0 + w + 6, y: cy, size: fs, fill: theme.muted, baseline: "middle", text })
    } else if (w > tw + 12 && !paint.stroke) {
      nodes.push({
        kind: "text",
        role: "value-label",
        x: x0 + w - 6,
        y: cy,
        size: fs,
        fill: textOn(paint.fill, "#111111", "#FAFAFA"),
        anchor: "end",
        baseline: "middle",
        text,
      })
    } else {
      nodes.push({
        kind: "text",
        role: "value-label",
        x: x0 - 6,
        y: cy,
        size: fs,
        fill: theme.muted,
        anchor: "end",
        baseline: "middle",
        text,
      })
    }
  })

  return scene(theme, width, height, nodes, [], paints.patterns)
}

import { num, yColumns } from "../data"
import { formatter } from "../format"
import { header, type Paint, Paints } from "../layout"
import { linear, niceTicks } from "../scale"
import type { Node, Scene } from "../scene"
import type { ChartSpec } from "../spec"
import { typeface } from "../text"
import type { Theme } from "../theme"
import { clamp, roundRect, scene } from "./common"

interface Row {
  name: string
  base: number | null
  cand: number | null
  baseErr: number
  candErr: number
}

/** Baseline vs candidate per benchmark, with error bars and a delta column. */
export function bench(spec: ChartSpec, theme: Theme, width: number, fixedHeight?: number): Scene {
  const { measure, truncate } = typeface(theme.font)
  const nodes: Node[] = []
  const notes: { message: string; fix?: string }[] = []
  const paints = new Paints(theme)
  const pad = theme.padding
  const fs = theme.fontSize
  const [baseCol, candCol] = yColumns(spec) as [string, string]
  const errCols = spec.error === undefined ? [] : Array.isArray(spec.error) ? spec.error : [spec.error, spec.error]
  const lowerIsBetter = spec.lowerIsBetter ?? true

  const rows: Row[] = (spec.data ?? []).map((r) => ({
    name: String(r[spec.x!] ?? ""),
    base: num(r[baseCol]),
    cand: num(r[candCol]),
    baseErr: errCols[0] ? Math.abs(num(r[errCols[0]]) ?? 0) : 0,
    candErr: errCols[1] ? Math.abs(num(r[errCols[1]]) ?? 0) : 0,
  }))

  const candPaint = paints.series(0)
  // Baseline stays neutral; hatched themes keep the hatch so the two bars differ by more than color.
  const basePaint: Paint = theme.hatch ? { ...paints.series(1), stroke: theme.muted } : { fill: theme.neutral, color: theme.neutral }
  const top = header(spec, theme, width, nodes, [
    { name: baseCol, paint: basePaint },
    { name: candCol, paint: candPaint },
  ])

  const hi = Math.max(1e-9, ...rows.flatMap((r) => [(r.base ?? 0) + r.baseErr, (r.cand ?? 0) + r.candErr]))
  const fmt = formatter(spec.format, hi)

  let noisy = 0
  const deltas = rows.map((r) => {
    if (r.base === null || r.cand === null || r.base === 0) return { text: "–", sub: "", color: theme.muted }
    const d = ((r.cand - r.base) / Math.abs(r.base)) * 100
    const mag = Math.abs(d) >= 10 ? Math.round(Math.abs(d)) : Math.abs(d).toFixed(1)
    const text = `${d > 0 ? "+" : d < 0 ? "−" : "±"}${mag}%`
    // Overlapping error intervals: the difference may be noise.
    const overlap = (r.baseErr || r.candErr) && Math.abs(r.cand - r.base) <= r.baseErr + r.candErr
    if (overlap) noisy++
    const better = lowerIsBetter ? d < 0 : d > 0
    const color = overlap || Math.abs(d) < 0.5 ? theme.muted : better ? theme.positive : theme.negative
    return { text: overlap ? `${text} ~` : text, sub: `${fmt(r.base)} → ${fmt(r.cand)}`, color }
  })
  if (noisy) {
    notes.push({
      message: `${noisy} difference(s) are within the error bars and may be noise (marked ~).`,
      fix: "Run more iterations, or report these as no change.",
    })
  }

  const labels = rows.map((r) => truncate(r.name, fs, width * 0.28))
  const labelW = Math.max(...labels.map((l) => measure(l, fs)))
  const deltaW = Math.max(...deltas.map((d) => Math.max(measure(d.text, fs + 1, 600), measure(d.sub, fs - 1))))
  const left = pad + labelW + 14
  const right = width - pad - deltaW - 20
  const groupH = Math.max(fs * 2 + 18, 40)
  const plotTop = top + 4
  const height = fixedHeight ?? Math.ceil(plotTop + rows.length * groupH + fs + 12 + pad)
  const bottom = height - pad - fs - 12
  const gh = (bottom - plotTop) / Math.max(1, rows.length)

  const ticks = niceTicks(0, hi, clamp(Math.round((right - left) / 90), 2, 6))
  const xs = linear(0, ticks.at(-1)!, left, right)
  for (const t of ticks) {
    const x = xs(t)
    if (t !== 0)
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
      text: fmt(t),
    })
  }

  const bh = clamp((gh - 14) / 2, 4, 11)
  rows.forEach((r, i) => {
    const cy = plotTop + gh * (i + 0.5)
    nodes.push({
      kind: "text",
      role: "y-label",
      x: left - 14,
      y: cy,
      size: fs,
      fill: theme.foreground,
      anchor: "end",
      baseline: "middle",
      text: labels[i]!,
    })
    const bars: [number | null, number, Paint, number][] = [
      [r.base, r.baseErr, basePaint, cy - bh - 1.5],
      [r.cand, r.candErr, candPaint, cy + 1.5],
    ]
    for (const [v, e, paint, y] of bars) {
      if (v === null) continue
      const w = Math.max(1, xs(v) - left)
      const rr = Math.min(theme.radius, bh / 2)
      nodes.push({
        kind: "path",
        role: "mark",
        d: roundRect(left, y, w, bh, [0, rr, rr, 0]),
        fill: paint.fill,
        ...(paint.stroke && { stroke: paint.stroke, width: 1 }),
      })
      if (e > 0) {
        const ym = y + bh / 2
        const [x0, x1] = [xs(Math.max(0, v - e)), xs(v + e)]
        nodes.push({ kind: "line", role: "grid", x1: x0, x2: x1, y1: ym, y2: ym, stroke: theme.foreground, width: 1 })
        for (const x of [x0, x1])
          nodes.push({ kind: "line", role: "grid", x1: x, x2: x, y1: ym - 3.5, y2: ym + 3.5, stroke: theme.foreground, width: 1 })
      }
    }
    const d = deltas[i]!
    nodes.push({
      kind: "text",
      role: "value-label",
      x: width - pad,
      y: cy - 2,
      size: fs + 1,
      weight: 600,
      fill: d.color,
      anchor: "end",
      text: d.text,
    })
    if (d.sub)
      nodes.push({
        kind: "text",
        role: "value-label",
        x: width - pad,
        y: cy + 3,
        size: fs - 1,
        fill: theme.muted,
        anchor: "end",
        baseline: "hanging",
        text: d.sub,
      })
  })
  nodes.push({ kind: "line", role: "baseline", x1: left, x2: left, y1: plotTop, y2: bottom, stroke: theme.axis, width: 1 })

  const s = scene(theme, width, height, nodes, [], paints.patterns)
  s.notes = notes
  return s
}

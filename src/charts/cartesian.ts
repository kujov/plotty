import { type Series, toCategoryData } from "../data"
import { formatter } from "../format"
import { header, type Paint, Paints } from "../layout"
import { type Band, band, linear, niceTicks } from "../scale"
import type { Gradient, Node, Scene } from "../scene"
import type { ChartSpec } from "../spec"
import { typeface } from "../text"
import { isDark, type Theme } from "../theme"
import { clamp, curvePath, type Pt, roundRect, scene } from "./common"

const TILT = 40
const SIN = Math.sin((TILT * Math.PI) / 180)
const COS = Math.cos((TILT * Math.PI) / 180)
const RULE_DASH = "3 4"

interface Ctx {
  spec: ChartSpec
  theme: Theme
  width: number
  height: number
  nodes: Node[]
  paints: Paints
  categories: string[]
  series: Series[]
  stacked: boolean
  labels: boolean
  rules: { value: number; label: string }[]
  lo: number
  hi: number
  top: number
  fmt: (v: number) => string
  type: ReturnType<typeof typeface>
}

/** bar, line and area charts over a category axis. */
export function cartesian(spec: ChartSpec, theme: Theme, width: number, height: number): Scene {
  const nodes: Node[] = []
  const paints = new Paints(theme)
  const { categories, series } = toCategoryData(spec)
  const stacked = !!spec.stacked && (spec.type === "bar" || spec.type === "area")

  const items =
    spec.legend !== false && (series.length > 1 || spec.series) ? series.map((s, i) => ({ name: s.name, paint: paints.series(i) })) : []
  const top = header(spec, theme, width, nodes, items)

  let lo = Infinity
  let hi = -Infinity
  if (stacked) {
    categories.forEach((_, i) => {
      let pos = 0
      let neg = 0
      for (const s of series) {
        const v = s.values[i] ?? 0
        if (v >= 0) pos += v
        else neg += v
      }
      lo = Math.min(lo, neg)
      hi = Math.max(hi, pos)
    })
  } else {
    for (const s of series) for (const v of s.values) if (v !== null) [lo, hi] = [Math.min(lo, v), Math.max(hi, v)]
  }
  if (!Number.isFinite(lo)) [lo, hi] = [0, 1]

  const values = series.flatMap((s) => s.values.filter((v): v is number => v !== null))
  const mean = values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0
  const fmt = formatter(spec.format, Math.max(Math.abs(lo), Math.abs(hi)))
  const rules = (spec.rules ?? []).map((r) => {
    // A computed mean gets ticks-level precision, not 47.14.
    const value = r.y === "mean" ? (Math.abs(mean) >= 10 ? Math.round(mean) : Math.round(mean * 10) / 10) : r.y
    const name = r.label ?? (r.y === "mean" ? "Avg" : "")
    return { value, label: name ? `${name} ${fmt(value)}` : fmt(value) }
  })
  for (const r of rules) [lo, hi] = [Math.min(lo, r.value), Math.max(hi, r.value)]

  // Bars and areas must start at zero. Lines may zoom in when the data sits far from zero.
  const zoom = spec.type === "line" && ((lo > 0 && lo > hi * 0.5) || (hi < 0 && hi < lo * 0.5))
  if (!zoom) [lo, hi] = [Math.min(lo, 0), Math.max(hi, 0)]

  const horizontal = spec.type === "bar" && !!spec.horizontal
  const labels = spec.labels ?? (horizontal && series.length === 1 && categories.length <= 16)
  const ctx: Ctx = {
    spec,
    theme,
    width,
    height,
    nodes,
    paints,
    categories,
    series,
    stacked,
    labels,
    rules,
    lo,
    hi,
    top,
    fmt,
    type: typeface(theme.font),
  }

  const gradients: Gradient[] = []
  if (horizontal) horizontalBars(ctx)
  else verticalChart(ctx, gradients)
  return scene(theme, width, height, nodes, gradients, paints.patterns)
}

/** Fill for bar `i` of series `j`: accent for the highlighted category, neutral for the rest. */
function barPaint(ctx: Ctx, i: number, j: number): Paint {
  const { spec, theme, paints, categories, series } = ctx
  if (spec.highlight !== undefined && series.length === 1) {
    return categories[i] === spec.highlight ? paints.series(0) : { fill: theme.neutral, color: theme.neutral }
  }
  if (spec.colorBy === "category" && series.length === 1) return paints.series(i)
  return paints.series(j)
}

function verticalChart(ctx: Ctx, gradients: Gradient[]) {
  const { spec, theme, width, height, nodes, categories, series, fmt, rules } = ctx
  const { measure, truncate } = ctx.type
  const pad = theme.padding
  const fs = theme.fontSize
  const isBar = spec.type === "bar"
  const highlightLabel = isBar && spec.highlight !== undefined && series.length === 1
  const plotTop = ctx.top + (ctx.labels || highlightLabel ? fs + 8 : 6)

  const ticks = niceTicks(ctx.lo, ctx.hi, clamp(Math.round((height - plotTop - pad - fs * 3) / 56), 3, 7))
  const d0 = ticks[0]!
  const d1 = ticks.at(-1)!
  const tickLabels = ticks.map(fmt)
  const axisW = theme.yAxis === "none" ? 0 : Math.max(...[...tickLabels, ...rules.map((r) => r.label)].map((t) => measure(t, fs, 500))) + 10
  let left = pad + (theme.yAxis === "left" ? axisW : 0)
  const right = width - pad - (theme.yAxis === "right" ? axisW : 0)
  const n = categories.length
  const makeBand = () => (isBar ? band(n, left, right, series.length > 1 && !stacked(ctx) ? 0.25 : 0.42, 0.18) : band(n, left, right, 0, 0))
  let b = makeBand()

  // X labels: straight if they fit. Few categories tilt, many thin out.
  let xLabels = categories
  let tilted = false
  let every = 1
  const widest = Math.max(...categories.map((c) => measure(c, fs)))
  if (widest > b.step - 8) {
    if (n <= 16) {
      tilted = true
      xLabels = categories.map((c) => truncate(c, fs, 130))
      const minStep = (fs * 1.25) / SIN
      if (b.step < minStep) every = Math.ceil(minStep / b.step)
      const overhang = measure(xLabels[0]!, fs) * COS - (b.center(0) - pad)
      if (overhang > 0) {
        left += overhang
        b = makeBand()
      }
    } else {
      every = Math.ceil((widest + 16) / b.step)
    }
  }
  const labelW = Math.max(...xLabels.map((l) => measure(l, fs)))
  const axisH = tilted ? labelW * SIN + fs * COS + 12 : fs + 12
  const bottom = height - pad - axisH
  const ys = linear(d0, d1, bottom, plotTop)

  const ruleYs = rules.map((r) => ys(r.value))
  ticks.forEach((t, i) => {
    const y = ys(t)
    if (t !== 0 || d0 > 0)
      nodes.push({ kind: "line", role: "grid", x1: left, x2: right, y1: y, y2: y, stroke: theme.grid, width: 1, dash: theme.gridDash })
    if (theme.yAxis === "none" || ruleYs.some((ry) => Math.abs(ry - y) < fs * 1.2)) return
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
      text: tickLabels[i]!,
    })
  })

  xLabels.forEach((label, i) => {
    if (i % every !== 0) return
    const x = b.center(i)
    nodes.push(
      tilted
        ? {
            kind: "text",
            role: "x-label",
            x: x + 3,
            y: bottom + 10,
            size: fs,
            fill: theme.muted,
            anchor: "end",
            baseline: "hanging",
            rotate: -TILT,
            text: label,
          }
        : {
            kind: "text",
            role: "x-label",
            x,
            y: bottom + 10,
            size: fs,
            fill: theme.muted,
            anchor: "middle",
            baseline: "hanging",
            text: label,
          },
    )
  })

  if (isBar) bars(ctx, b, ys)
  else if (spec.type === "area") areas(ctx, b, ys, gradients)
  else lines(ctx, b, ys)

  const base = d0 <= 0 && d1 >= 0 ? ys(0) : bottom
  nodes.push({ kind: "line", role: "baseline", x1: left, x2: right, y1: base, y2: base, stroke: theme.axis, width: 1 })

  rules.forEach((r, i) => {
    const y = ruleYs[i]!
    nodes.push({ kind: "line", role: "grid", x1: left, x2: right, y1: y, y2: y, stroke: theme.foreground, width: 1, dash: RULE_DASH })
    const label =
      theme.yAxis === "right"
        ? { x: right + 10, y, anchor: "start" as const, baseline: "middle" as const }
        : theme.yAxis === "left"
          ? { x: left - 10, y, anchor: "end" as const, baseline: "middle" as const }
          : { x: right, y: y - 6, anchor: "end" as const, baseline: "alphabetic" as const }
    nodes.push({ kind: "text", role: "y-label", size: fs, weight: 500, fill: theme.foreground, text: r.label, ...label })
  })
}

const stacked = (ctx: Ctx) => ctx.stacked

function bars(ctx: Ctx, b: Band, ys: (v: number) => number) {
  const { spec, theme, nodes, categories, series, fmt } = ctx
  const groups = ctx.stacked ? 1 : series.length
  const gw = b.bandwidth / groups
  const gap = groups > 1 ? Math.min(3, gw * 0.15) : 0
  const valueLabels: Node[] = []

  categories.forEach((cat, i) => {
    let pos = 0
    let neg = 0
    const lastPos = series.findLastIndex((s) => (s.values[i] ?? 0) > 0)
    const lastNeg = series.findLastIndex((s) => (s.values[i] ?? 0) < 0)
    series.forEach((s, j) => {
      const v = s.values[i]
      if (v === null || v === undefined) return
      let x = b.start(i)
      let w = b.bandwidth
      let from = 0
      if (ctx.stacked) {
        from = v >= 0 ? pos : neg
        if (v >= 0) pos += v
        else neg += v
      } else {
        x += j * gw + gap / 2
        w = gw - gap
      }
      const y0 = ys(from)
      const y1 = ys(from + v)
      const r = !ctx.stacked || j === (v >= 0 ? lastPos : lastNeg) ? Math.min(theme.radius, w / 2) : 0
      const corners = v >= 0 ? [r, r, 0, 0] : [0, 0, r, r]
      const paint = barPaint(ctx, i, j)
      nodes.push({
        kind: "path",
        role: "mark",
        series: s.name,
        d: roundRect(x, Math.min(y0, y1), w, Math.abs(y1 - y0), corners),
        fill: paint.fill,
        ...(paint.stroke ? { stroke: paint.stroke, width: 1 } : ctx.stacked && { stroke: theme.background, width: 1 }),
      })
      const highlighted = spec.highlight !== undefined && cat === spec.highlight && series.length === 1
      if ((ctx.labels && !ctx.stacked) || highlighted) {
        valueLabels.push({
          kind: "text",
          role: "value-label",
          x: x + w / 2,
          y: v >= 0 ? y1 - 7 : y1 + 7,
          size: theme.fontSize,
          weight: highlighted ? 600 : 500,
          fill: highlighted ? paint.color : theme.foreground,
          anchor: "middle",
          baseline: v >= 0 ? "alphabetic" : "hanging",
          text: fmt(v),
        })
      }
    })
  })
  nodes.push(...valueLabels)
}

/** Points of each non-null run, for drawing lines with gaps. */
function runs(values: (number | null)[], x: (i: number) => number, y: (v: number) => number): Pt[][] {
  const out: Pt[][] = []
  let cur: Pt[] = []
  values.forEach((v, i) => {
    if (v === null) {
      if (cur.length) out.push(cur)
      cur = []
    } else cur.push([x(i), y(v)])
  })
  if (cur.length) out.push(cur)
  return out
}

function endDot(ctx: Ctx, pts: Pt[][], color: string, series: string) {
  const last = pts.at(-1)?.at(-1)
  if (!last) return
  ctx.nodes.push({
    kind: "circle",
    role: "mark",
    series,
    cx: last[0],
    cy: last[1],
    r: 3.5,
    fill: color,
    stroke: ctx.theme.background,
    width: 2,
  })
}

function lines(ctx: Ctx, b: Band, ys: (v: number) => number) {
  const { spec, theme, nodes, series, paints } = ctx
  series.forEach((s, j) => {
    const { color } = paints.series(j)
    const pts = runs(s.values, b.center, ys)
    const d = pts.map((run) => curvePath(run, spec.curve)).join("")
    nodes.push({ kind: "path", role: "mark", series: s.name, d, stroke: color, width: theme.lineWidth })
    endDot(ctx, pts, color, s.name)
  })
}

function areas(ctx: Ctx, b: Band, ys: (v: number) => number, gradients: Gradient[]) {
  const { spec, theme, nodes, categories, series, paints } = ctx
  if (ctx.stacked) {
    const floor = categories.map(() => 0)
    series.forEach((s, j) => {
      const paint = paints.series(j)
      const lower = floor.map((v, i): Pt => [b.center(i), ys(v)])
      const upper = floor.map((v, i): Pt => [b.center(i), ys(v + (s.values[i] ?? 0))])
      for (let i = 0; i < floor.length; i++) floor[i] = floor[i]! + (s.values[i] ?? 0)
      const d = `${curvePath(upper, spec.curve)}${curvePath([...lower].reverse(), spec.curve, true)}Z`
      nodes.push({ kind: "path", role: "mark", series: s.name, d, fill: paint.fill, opacity: paint.stroke ? 1 : 0.85 })
      nodes.push({ kind: "path", role: "mark", series: s.name, d: curvePath(upper, spec.curve), stroke: paint.color, width: 1.25 })
    })
    return
  }
  const base = ys(Math.max(ctx.lo, 0))
  const strength = isDark(theme) ? 0.42 : 0.2
  series.forEach((s, j) => {
    const paint = paints.series(j)
    const id = `pl-area-${j}`
    if (!paint.stroke) gradients.push({ id, color: paint.color, from: series.length > 1 ? strength * 0.6 : strength, to: 0 })
    const pts = runs(s.values, b.center, ys)
    for (const run of pts) {
      const d = `${curvePath(run, spec.curve)}L${run.at(-1)![0]},${base}L${run[0]![0]},${base}Z`
      nodes.push({ kind: "path", role: "mark", series: s.name, d, fill: paint.stroke ? paint.fill : `url(#${id})` })
    }
    nodes.push({
      kind: "path",
      role: "mark",
      series: s.name,
      d: pts.map((run) => curvePath(run, spec.curve)).join(""),
      stroke: paint.color,
      width: theme.lineWidth,
    })
    endDot(ctx, pts, paint.color, s.name)
  })
}

function horizontalBars(ctx: Ctx) {
  const { spec, theme, width, height, nodes, categories, series, fmt, rules } = ctx
  const { measure, truncate } = ctx.type
  const pad = theme.padding
  const fs = theme.fontSize
  const labels = categories.map((c) => truncate(c, fs, width * 0.3))
  const left = pad + Math.max(...labels.map((l) => measure(l, fs))) + 14
  const valueW = ctx.labels ? Math.max(...series.flatMap((s) => s.values.map((v) => (v === null ? 0 : measure(fmt(v), fs, 500))))) + 12 : 0
  const right = width - pad - valueW
  const bottom = height - pad - (theme.yAxis === "none" ? 0 : fs + 12)
  const plotTop = ctx.top + 4 + (rules.length ? fs + 8 : 0)

  const ticks = niceTicks(ctx.lo, ctx.hi, clamp(Math.round((right - left) / 90), 2, 6))
  const d0 = ticks[0]!
  const d1 = ticks.at(-1)!
  const xs = linear(d0, d1, left, right)
  const b = band(categories.length, plotTop, bottom, series.length > 1 && !ctx.stacked ? 0.25 : 0.38, 0.12)

  for (const t of ticks) {
    const x = xs(t)
    if (t !== 0)
      nodes.push({ kind: "line", role: "grid", x1: x, x2: x, y1: plotTop, y2: bottom, stroke: theme.grid, width: 1, dash: theme.gridDash })
    if (theme.yAxis !== "none") {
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
  }
  labels.forEach((label, i) => {
    const hot = spec.highlight !== undefined && categories[i] === spec.highlight
    nodes.push({
      kind: "text",
      role: "y-label",
      x: left - 14,
      y: b.center(i),
      size: fs,
      weight: hot ? 600 : 400,
      fill: hot ? theme.foreground : theme.muted,
      anchor: "end",
      baseline: "middle",
      text: label,
    })
  })

  const groups = ctx.stacked ? 1 : series.length
  const gh = b.bandwidth / groups
  const gap = groups > 1 ? Math.min(3, gh * 0.15) : 0
  const valueLabels: Node[] = []
  categories.forEach((cat, i) => {
    let pos = 0
    let neg = 0
    const lastPos = series.findLastIndex((s) => (s.values[i] ?? 0) > 0)
    const lastNeg = series.findLastIndex((s) => (s.values[i] ?? 0) < 0)
    series.forEach((s, j) => {
      const v = s.values[i]
      if (v === null || v === undefined) return
      let y = b.start(i)
      let h = b.bandwidth
      let from = 0
      if (ctx.stacked) {
        from = v >= 0 ? pos : neg
        if (v >= 0) pos += v
        else neg += v
      } else {
        y += j * gh + gap / 2
        h = gh - gap
      }
      const x0 = xs(from)
      const x1 = xs(from + v)
      const r = !ctx.stacked || j === (v >= 0 ? lastPos : lastNeg) ? Math.min(theme.radius, h / 2) : 0
      const corners = v >= 0 ? [0, r, r, 0] : [r, 0, 0, r]
      const paint = barPaint(ctx, i, j)
      nodes.push({
        kind: "path",
        role: "mark",
        series: s.name,
        d: roundRect(Math.min(x0, x1), y, Math.abs(x1 - x0), h, corners),
        fill: paint.fill,
        ...(paint.stroke ? { stroke: paint.stroke, width: 1 } : ctx.stacked && { stroke: theme.background, width: 1 }),
      })
      if (ctx.labels && !ctx.stacked) {
        const hot = spec.highlight !== undefined && cat === spec.highlight
        valueLabels.push({
          kind: "text",
          role: "value-label",
          x: v >= 0 ? x1 + 8 : x1 - 8,
          y: y + h / 2,
          size: fs,
          weight: hot ? 600 : 500,
          fill: hot ? paint.color : theme.foreground,
          anchor: v >= 0 ? "start" : "end",
          baseline: "middle",
          text: fmt(v),
        })
      }
    })
  })
  nodes.push(...valueLabels)
  const base = d0 <= 0 && d1 >= 0 ? xs(0) : left
  nodes.push({ kind: "line", role: "baseline", x1: base, x2: base, y1: plotTop, y2: bottom, stroke: theme.axis, width: 1 })

  for (const r of rules) {
    const x = xs(r.value)
    nodes.push({ kind: "line", role: "grid", x1: x, x2: x, y1: plotTop, y2: bottom, stroke: theme.foreground, width: 1, dash: RULE_DASH })
    nodes.push({
      kind: "text",
      role: "value-label",
      x,
      y: plotTop - 8,
      size: fs,
      weight: 500,
      fill: theme.foreground,
      anchor: "middle",
      text: r.label,
    })
  }
}

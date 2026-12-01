import { type Series, toCategoryData } from "../data"
import { formatter } from "../format"
import { colorAt, header, legend } from "../layout"
import { band, linear, niceTicks } from "../scale"
import type { Gradient, Node, Scene } from "../scene"
import type { ChartSpec } from "../spec"
import { measure, truncate } from "../text"
import type { Theme } from "../theme"
import { clamp, f, roundRect, scene } from "./common"

const TILT = 40
const SIN = Math.sin((TILT * Math.PI) / 180)
const COS = Math.cos((TILT * Math.PI) / 180)

interface Ctx {
  spec: ChartSpec
  theme: Theme
  width: number
  height: number
  nodes: Node[]
  categories: string[]
  series: Series[]
  stacked: boolean
  showLabels: boolean
  lo: number
  hi: number
  top: number
  fmt: (v: number) => string
}

/** bar, line and area charts over a category axis. */
export function cartesian(spec: ChartSpec, theme: Theme, width: number, height: number): Scene {
  const nodes: Node[] = []
  const { categories, series } = toCategoryData(spec)
  const stacked = !!spec.stacked && (spec.type === "bar" || spec.type === "area")

  let top = header(spec, theme, width, nodes)
  if (series.length > 1 || spec.series) {
    const items = series.map((s, i) => ({ name: s.name, color: colorAt(theme, i) }))
    top += legend(items, theme, theme.padding, top, width - theme.padding * 2, nodes) + 8
  }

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
  // Bars and areas must start at zero. Lines may zoom in when the data sits far from zero.
  const zoom = spec.type === "line" && ((lo > 0 && lo > hi * 0.5) || (hi < 0 && hi < lo * 0.5))
  if (!zoom) [lo, hi] = [Math.min(lo, 0), Math.max(hi, 0)]

  const showLabels = spec.labels ?? (spec.type === "bar" && series.length === 1 && categories.length <= 12 && !stacked)
  const fmt = formatter(spec.format, Math.max(Math.abs(lo), Math.abs(hi)))
  const ctx: Ctx = { spec, theme, width, height, nodes, categories, series, stacked, showLabels, lo, hi, top, fmt }

  const gradients: Gradient[] = []
  if (spec.type === "bar" && spec.horizontal) horizontalBars(ctx)
  else verticalChart(ctx, gradients)
  return scene(theme, width, height, nodes, gradients)
}

function verticalChart(ctx: Ctx, gradients: Gradient[]) {
  const { spec, theme, width, height, nodes, categories, series, stacked, fmt } = ctx
  const pad = theme.padding
  const fs = theme.fontSize
  const isBar = spec.type === "bar"
  const plotTop = ctx.top + (ctx.showLabels ? fs + 4 : 6)

  const ticks = niceTicks(ctx.lo, ctx.hi, clamp(Math.round((height - plotTop - pad - fs * 3) / 56), 3, 8))
  const d0 = ticks[0]!
  const d1 = ticks.at(-1)!
  const tickLabels = ticks.map(fmt)
  let left = pad + Math.max(...tickLabels.map((t) => measure(t, fs))) + 10
  const right = width - pad
  const n = categories.length
  const makeBand = () => (isBar ? band(n, left, right, series.length > 1 && !stacked ? 0.22 : 0.32, 0.14) : band(n, left, right, 0, 0))
  let b = makeBand()

  // X labels: straight if they fit, tilted if not, thinned if even tilted ones collide.
  let labels = categories
  let tilted = false
  let every = 1
  if (Math.max(...categories.map((c) => measure(c, fs))) > b.step - 8) {
    tilted = true
    labels = categories.map((c) => truncate(c, fs, 130))
    const minStep = (fs * 1.25) / SIN
    if (b.step < minStep) every = Math.ceil(minStep / b.step)
    const overhang = measure(labels[0]!, fs) * COS - (b.center(0) - pad)
    if (overhang > 0) {
      left += overhang
      b = makeBand()
    }
  }
  const labelW = Math.max(...labels.map((l) => measure(l, fs)))
  const axisH = tilted ? labelW * SIN + fs * COS + 12 : fs + 12
  const bottom = height - pad - axisH
  const ys = linear(d0, d1, bottom, plotTop)

  ticks.forEach((t, i) => {
    const y = ys(t)
    if (t !== 0) nodes.push({ kind: "line", role: "grid", x1: left, x2: right, y1: y, y2: y, stroke: theme.grid, width: 1 })
    nodes.push({
      kind: "text",
      role: "y-label",
      x: left - 10,
      y,
      size: fs,
      fill: theme.muted,
      anchor: "end",
      baseline: "middle",
      text: tickLabels[i]!,
    })
  })

  labels.forEach((label, i) => {
    if (i % every !== 0) return
    const x = b.center(i)
    if (tilted) {
      nodes.push({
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
      })
    } else {
      nodes.push({
        kind: "text",
        role: "x-label",
        x,
        y: bottom + 10,
        size: fs,
        fill: theme.muted,
        anchor: "middle",
        baseline: "hanging",
        text: label,
      })
    }
  })

  if (isBar) bars(ctx, b, ys)
  else if (spec.type === "area") areas(ctx, b, ys, gradients)
  else lines(ctx, b, ys)

  const base = d0 <= 0 && d1 >= 0 ? ys(0) : bottom
  nodes.push({ kind: "line", role: "baseline", x1: left, x2: right, y1: base, y2: base, stroke: theme.axis, width: 1 })
}

function bars(ctx: Ctx, b: ReturnType<typeof band>, ys: (v: number) => number) {
  const { theme, nodes, categories, series, stacked, fmt } = ctx
  const groups = stacked ? 1 : series.length
  const gw = b.bandwidth / groups
  const gap = groups > 1 ? Math.min(3, gw * 0.15) : 0
  const labels: Node[] = []

  categories.forEach((_, i) => {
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
      if (stacked) {
        from = v >= 0 ? pos : neg
        if (v >= 0) pos += v
        else neg += v
      } else {
        x += j * gw + gap / 2
        w = gw - gap
      }
      const y0 = ys(from)
      const y1 = ys(from + v)
      const r = !stacked || j === (v >= 0 ? lastPos : lastNeg) ? Math.min(theme.radius, w / 2) : 0
      const corners = v >= 0 ? [r, r, 0, 0] : [0, 0, r, r]
      const color = colorAt(theme, j)
      nodes.push({
        kind: "path",
        role: "mark",
        series: s.name,
        d: roundRect(x, Math.min(y0, y1), w, Math.abs(y1 - y0), corners),
        fill: color,
        ...(stacked && { stroke: theme.background, width: 1 }),
      })
      if (ctx.showLabels && !stacked) {
        const y = v >= 0 ? y1 - 6 : y1 + 6
        labels.push({
          kind: "text",
          role: "value-label",
          x: x + w / 2,
          y,
          size: theme.fontSize,
          weight: 500,
          fill: theme.foreground,
          anchor: "middle",
          baseline: v >= 0 ? "alphabetic" : "hanging",
          text: fmt(v),
        })
      }
    })
  })
  nodes.push(...labels)
}

function lines(ctx: Ctx, b: ReturnType<typeof band>, ys: (v: number) => number) {
  const { theme, nodes, categories, series } = ctx
  const dots = categories.length <= 24
  series.forEach((s, j) => {
    const color = colorAt(theme, j)
    nodes.push({ kind: "path", role: "mark", series: s.name, d: polyline(s.values, b.center, ys), stroke: color, width: theme.lineWidth })
    if (!dots) return
    s.values.forEach((v, i) => {
      if (v === null) return
      nodes.push({
        kind: "circle",
        role: "mark",
        series: s.name,
        cx: b.center(i),
        cy: ys(v),
        r: 3.25,
        fill: color,
        stroke: theme.background,
        width: 1.5,
      })
    })
  })
}

function areas(ctx: Ctx, b: ReturnType<typeof band>, ys: (v: number) => number, gradients: Gradient[]) {
  const { theme, nodes, categories, series, stacked } = ctx
  if (stacked) {
    const floor = categories.map(() => 0)
    series.forEach((s, j) => {
      const color = colorAt(theme, j)
      const lower = [...floor]
      const upper = floor.map((v, i) => v + (s.values[i] ?? 0))
      floor.splice(0, floor.length, ...upper)
      const forward = upper.map((v, i) => `${i ? "L" : "M"}${f(b.center(i))},${f(ys(v))}`).join("")
      const back = lower
        .map((v, i) => `L${f(b.center(i))},${f(ys(v))}`)
        .reverse()
        .join("")
      nodes.push({ kind: "path", role: "mark", series: s.name, d: `${forward + back}Z`, fill: color, opacity: 0.88 })
      nodes.push({ kind: "path", role: "mark", series: s.name, d: polyline(upper, b.center, ys), stroke: color, width: 1.5 })
    })
    return
  }
  const base = ys(Math.max(ctx.lo, 0))
  series.forEach((s, j) => {
    const color = colorAt(theme, j)
    const id = `pl-area-${j}`
    gradients.push({ id, color, from: series.length > 1 ? 0.22 : 0.32, to: 0.02 })
    for (const run of runs(s.values)) {
      const pts = run.map((i) => `${f(b.center(i))},${f(ys(s.values[i]!))}`)
      const d = `M${f(b.center(run[0]!))},${f(base)}L${pts.join("L")}L${f(b.center(run.at(-1)!))},${f(base)}Z`
      nodes.push({ kind: "path", role: "mark", series: s.name, d, fill: `url(#${id})` })
    }
    nodes.push({ kind: "path", role: "mark", series: s.name, d: polyline(s.values, b.center, ys), stroke: color, width: theme.lineWidth })
  })
}

/** Index runs of consecutive non-null values. */
function runs(values: (number | null)[]): number[][] {
  const out: number[][] = []
  let cur: number[] = []
  values.forEach((v, i) => {
    if (v === null) {
      if (cur.length) out.push(cur)
      cur = []
    } else cur.push(i)
  })
  if (cur.length) out.push(cur)
  return out
}

function polyline(values: (number | null)[], x: (i: number) => number, y: (v: number) => number): string {
  return runs(values)
    .map((run) => run.map((i, k) => `${k ? "L" : "M"}${f(x(i))},${f(y(values[i]!))}`).join(""))
    .join("")
}

function horizontalBars(ctx: Ctx) {
  const { theme, width, height, nodes, categories, series, stacked, fmt } = ctx
  const pad = theme.padding
  const fs = theme.fontSize
  const labels = categories.map((c) => truncate(c, fs, width * 0.3))
  const left = pad + Math.max(...labels.map((l) => measure(l, fs))) + 12
  const valueW = ctx.showLabels
    ? Math.max(...series.flatMap((s) => s.values.map((v) => (v === null ? 0 : measure(fmt(v), fs, 500))))) + 10
    : 0
  const right = width - pad - valueW
  const bottom = height - pad - fs - 10
  const plotTop = ctx.top + 4

  const ticks = niceTicks(ctx.lo, ctx.hi, clamp(Math.round((right - left) / 90), 2, 7))
  const d0 = ticks[0]!
  const d1 = ticks.at(-1)!
  const xs = linear(d0, d1, left, right)
  const b = band(categories.length, plotTop, bottom, series.length > 1 && !stacked ? 0.22 : 0.32, 0.1)

  for (const t of ticks) {
    const x = xs(t)
    if (t !== 0) nodes.push({ kind: "line", role: "grid", x1: x, x2: x, y1: plotTop, y2: bottom, stroke: theme.grid, width: 1 })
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
  labels.forEach((label, i) => {
    nodes.push({
      kind: "text",
      role: "y-label",
      x: left - 12,
      y: b.center(i),
      size: fs,
      fill: theme.muted,
      anchor: "end",
      baseline: "middle",
      text: label,
    })
  })

  const groups = stacked ? 1 : series.length
  const gh = b.bandwidth / groups
  const gap = groups > 1 ? Math.min(3, gh * 0.15) : 0
  const valueLabels: Node[] = []
  categories.forEach((_, i) => {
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
      if (stacked) {
        from = v >= 0 ? pos : neg
        if (v >= 0) pos += v
        else neg += v
      } else {
        y += j * gh + gap / 2
        h = gh - gap
      }
      const x0 = xs(from)
      const x1 = xs(from + v)
      const r = !stacked || j === (v >= 0 ? lastPos : lastNeg) ? Math.min(theme.radius, h / 2) : 0
      const corners = v >= 0 ? [0, r, r, 0] : [r, 0, 0, r]
      nodes.push({
        kind: "path",
        role: "mark",
        series: s.name,
        d: roundRect(Math.min(x0, x1), y, Math.abs(x1 - x0), h, corners),
        fill: colorAt(theme, j),
        ...(stacked && { stroke: theme.background, width: 1 }),
      })
      if (ctx.showLabels && !stacked) {
        valueLabels.push({
          kind: "text",
          role: "value-label",
          x: v >= 0 ? x1 + 6 : x1 - 6,
          y: y + h / 2,
          size: fs,
          weight: 500,
          fill: theme.foreground,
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
}

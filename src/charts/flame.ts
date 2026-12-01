import { mix, textOn } from "../color"
import { header, type LegendItem } from "../layout"
import { depth, type Frame, findFrame, parseProfile } from "../profile"
import type { Node, Scene } from "../scene"
import type { ChartSpec } from "../spec"
import { typeface } from "../text"
import { isDark, type Theme } from "../theme"
import { scene } from "./common"

const SEP = "\u0000"

/** Self time per call path, divided by `scale`, for diffing. */
function selfByPath(root: Frame, scale: number, prefix: string[], out = new Map<string, number>()): Map<string, number> {
  const key = [...prefix, root.name].join(SEP)
  out.set(key, (out.get(key) ?? 0) + root.self / (scale || 1))
  for (const c of root.children) selfByPath(c, scale, [...prefix, root.name], out)
  return out
}

function pct(v: number): string {
  const s = `${Math.abs(v) >= 10 ? Math.round(Math.abs(v)) : Math.abs(v).toFixed(1)}%`
  return v > 0 ? `+${s}` : v < 0 ? `−${s}` : s
}

/**
 * Flamegraph, or diff flamegraph when `baseline` is set. Frame width is total time.
 * Heat mode tints frames toward the accent by self time. Diff mode tints red where self time grew
 * and blue where it shrank; with `normalize`, it compares shares of each profile's total instead.
 */
export function flamegraph(spec: ChartSpec, theme: Theme, width: number, fixedHeight?: number): Scene {
  const { truncate, measure } = typeface(theme.font)
  const nodes: Node[] = []
  const notes: { message: string; fix?: string }[] = []
  const pad = theme.padding
  const fs = theme.fontSize
  const dark = isDark(theme)

  const after = parseProfile(spec.profile)
  const before = spec.baseline !== undefined ? parseProfile(spec.baseline) : undefined

  let root = after.root
  let crumbs: string[] = []
  if (spec.focus) {
    const hit = findFrame(after.root, spec.focus)
    if (hit) {
      root = hit.frame
      crumbs = hit.path
    }
  }

  const slower = theme.negative
  const faster = dark ? "#5AA9FF" : "#2563EB"
  const items: LegendItem[] = before
    ? [
        { name: "Slower", paint: { fill: slower, color: slower } },
        { name: "Faster", paint: { fill: faster, color: faster } },
      ]
    : []
  const headerSpec =
    before && !spec.kpi
      ? {
          ...spec,
          kpi: { value: pct(((after.root.total - before.root.total) / (before.root.total || 1)) * 100), unit: "total vs baseline" },
        }
      : spec
  let top = header(headerSpec, theme, width, nodes, items)

  if (crumbs.length) {
    const trail = truncate([...crumbs, root.name].join("  ›  "), fs, width - pad * 2)
    nodes.push({ kind: "text", role: "subtitle", x: pad, y: top + fs * 0.4, size: fs, fill: theme.muted, baseline: "middle", text: trail })
    top += fs + 14
  }

  const rowH = fs + 11
  const levels = depth(root)
  // Fit the stack: a shallow tree gets a short card, not a gap above the frames.
  const height = fixedHeight ?? Math.min(2400, Math.ceil(top + levels * rowH + pad))
  const fit = Math.max(1, Math.floor((height - top - pad) / rowH))
  if (levels > fit) {
    notes.push({
      message: `Stacks are ${levels} frames deep but only ${fit} fit; deeper frames are cut.`,
      fix: 'Raise "height", or set "focus" to a frame deeper in the stack.',
    })
  }

  const plotW = width - pad * 2
  const k = plotW / (root.total || 1)
  const base = mix(theme.background, theme.neutral, dark ? 0.75 : 0.6)
  const accent = theme.palette[0]!

  // Heat: tint by self share relative to the hottest frame.
  let maxSelf = 0
  const walk = (f: Frame) => {
    maxSelf = Math.max(maxSelf, f.self)
    f.children.forEach(walk)
  }
  walk(root)

  const scaleA = spec.normalize ? after.root.total : 1
  const beforeShares = before ? selfByPath(before.root, spec.normalize ? before.root.total : 1, []) : undefined
  const prefix = crumbs
  let maxDelta = 0
  const deltas = new Map<Frame, number>()
  if (beforeShares) {
    const collect = (f: Frame, path: string[]) => {
      const key = [...path, f.name].join(SEP)
      const d = f.self / (scaleA || 1) - (beforeShares.get(key) ?? 0)
      deltas.set(f, d)
      maxDelta = Math.max(maxDelta, Math.abs(d))
      for (const c of f.children) collect(c, [...path, f.name])
    }
    collect(root, prefix)
  }

  const fillFor = (f: Frame): string => {
    if (beforeShares) {
      const d = deltas.get(f) ?? 0
      if (!maxDelta || !d) return base
      return mix(base, d > 0 ? slower : faster, Math.sqrt(Math.abs(d) / maxDelta))
    }
    return maxSelf ? mix(base, accent, f.self / maxSelf) : base
  }

  const draw = (f: Frame, x: number, level: number) => {
    if (level >= fit) return
    const w = f.total * k
    if (w < 0.5) return
    const y = spec.icicle ? top + level * rowH : height - pad - (level + 1) * rowH
    const fill = fillFor(f)
    nodes.push({ kind: "rect", role: "mark", x, y, w: Math.max(0.5, w - 1), h: rowH - 1, r: Math.min(2, theme.radius), fill })
    if (w > measure("abc", fs) + 8) {
      const ink = textOn(fill, "#111111", "#FAFAFA")
      nodes.push({
        kind: "text",
        role: "value-label",
        x: x + 5,
        y: y + (rowH - 1) / 2,
        size: fs,
        fill: ink,
        baseline: "middle",
        text: truncate(f.name, fs, w - 10),
      })
    }
    let cx = x
    for (const c of f.children) {
      draw(c, cx, level + 1)
      cx += c.total * k
    }
  }
  draw(root, pad, 0)

  const s = scene(theme, width, height, nodes)
  s.notes = notes
  return s
}

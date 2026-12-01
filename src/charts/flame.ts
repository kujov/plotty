import { hash, mix, scaleHex, textOn } from "../color"
import { header, type LegendItem } from "../layout"
import { depth, type Frame, findFrame, parseProfile } from "../profile"
import type { ScaleName, Step } from "../scales"
import type { Node, Scene } from "../scene"
import type { ChartSpec } from "../spec"
import { type FontName, typeface } from "../text"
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
  const { truncate } = typeface(theme.font)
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

  const slower = scaleHex("red", 9, dark ? "dark" : "light")
  const faster = scaleHex("blue", 9, dark ? "dark" : "light")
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

  // Frame labels are code, so they use mono at a compact size, like profiler UIs.
  const labelFont: FontName = "mono"
  const mono = typeface(labelFont)
  const ls = Math.max(9, fs - 1)
  const rowH = ls + 8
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

  // Package: the name before the first "." "::" "/" or "#". Same package, same scale, across charts and runs.
  const pkg = (name: string) => name.split(/\.|::|\/|#/)[0] || name
  // Each package walks its own oklch.fyi scale, from a quiet step for cold frames to the step-9 solid for the hottest.
  const mode = dark ? "dark" : "light"
  const HUES: ScaleName[] = ["blue", "orange", "green", "purple", "pink", "cyan", "amber", "teal", "indigo", "lime", "tomato", "emerald"]
  const scaleOf = (name: string) => HUES[hash(pkg(name)) % HUES.length]!
  // Dark mode starts a step higher, since dark step 3 nearly matches the card.
  const coldStep = dark ? 4 : 3
  const ramp = (scale: ScaleName, t: number) => scaleHex(scale, (coldStep + Math.round(t * (9 - coldStep))) as Step, mode)
  const heat = (name: string, t: number) => ramp(scaleOf(name), t)

  // Heat: tint by self time relative to the hottest frame.
  let maxSelf = 0
  const walk = (f: Frame) => {
    maxSelf = Math.max(maxSelf, f.self)
    f.children.forEach(walk)
  }
  walk(root)

  const scaleA = spec.normalize ? after.root.total : 1
  const beforeShares = before ? selfByPath(before.root, spec.normalize ? before.root.total : 1, []) : undefined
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
    collect(root, crumbs)
  }

  const fillFor = (f: Frame): string => {
    if (beforeShares) {
      const d = deltas.get(f) ?? 0
      if (!maxDelta || !d) return base
      return ramp(d > 0 ? "red" : "blue", Math.sqrt(Math.abs(d) / maxDelta))
    }
    if (f === root || f.name === "all") return base
    return heat(f.name, maxSelf ? f.self / maxSelf : 0)
  }

  const draw = (f: Frame, x: number, level: number) => {
    if (level >= fit) return
    const w = f.total * k
    if (w < 0.5) return
    const y = spec.icicle ? top + level * rowH : height - pad - (level + 1) * rowH
    const fill = fillFor(f)
    nodes.push({ kind: "rect", role: "mark", x, y, w: Math.max(0.5, w - 1), h: rowH - 1, r: Math.min(1, theme.radius), fill })
    if (w > mono.measure("abc", ls) + 8) {
      const ink = textOn(fill, "#18181B", "#F4F4F5")
      const cy = y + (rowH - 1) / 2
      const name = mono.truncate(f.name, ls, w - 10)
      nodes.push({
        kind: "text",
        role: "value-label",
        x: x + 5,
        y: cy,
        size: ls,
        fill: ink,
        baseline: "middle",
        text: name,
        font: labelFont,
      })
      // Share of the shown root, right-aligned, when it fits beside the full name.
      const share = `${((f.total / (root.total || 1)) * 100).toFixed(f.total / root.total < 0.1 ? 1 : 0)}%`
      if (name === f.name && w > mono.measure(name, ls) + mono.measure(share, ls) + 22) {
        nodes.push({
          kind: "text",
          role: "value-label",
          x: x + w - 6,
          y: cy,
          size: ls,
          fill: mix(fill, ink, 0.6),
          anchor: "end",
          baseline: "middle",
          text: share,
          font: labelFont,
        })
      }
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

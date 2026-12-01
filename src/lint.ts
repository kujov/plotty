import { quadsOverlap, type Scene, type TextNode, textCorners } from "./scene"
import type { ChartSpec, Issue } from "./spec"
import type { Theme } from "./theme"

function luminance(hex: string): number | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return null
  const h = m[1]!.length === 3 ? [...m[1]!].map((c) => c + c).join("") : m[1]!
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}

export function contrast(a: string, b: string): number | null {
  const la = luminance(a)
  const lb = luminance(b)
  if (la === null || lb === null) return null
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

const ROLE_NAMES: Record<string, string> = {
  "x-label": "x-axis label",
  "y-label": "y-axis label",
  "value-label": "value label",
  legend: "legend entry",
  title: "title",
  subtitle: "subtitle",
  "center-label": "center label",
}

const OVERLAP_FIX: Record<string, string> = {
  "x-label": 'Shorten category names, raise "width", or use "horizontal": true.',
  "y-label": 'Shorten category names or raise "height".',
  "value-label": 'Set "labels": false, or raise "width".',
  legend: "Shorten series names.",
}

/** Design and geometry checks on the rendered scene. */
export function lint(scene: Scene, spec: ChartSpec, theme: Theme): Issue[] {
  const issues: Issue[] = []
  const warn = (message: string, fix?: string) => issues.push({ severity: "warning", path: "render", message, fix })

  for (const n of scene.notes ?? []) warn(n.message, n.fix)

  const texts = scene.nodes.filter((n): n is TextNode => n.kind === "text")
  const boxes = texts.map((t) => textCorners(t, scene.font))

  const overlaps = new Map<string, number>()
  for (let i = 0; i < texts.length; i++) {
    for (let j = i + 1; j < texts.length; j++) {
      if (!quadsOverlap(boxes[i]!, boxes[j]!)) continue
      const roles = [texts[i]!.role ?? "text", texts[j]!.role ?? "text"].sort().join("+")
      overlaps.set(roles, (overlaps.get(roles) ?? 0) + 1)
    }
  }
  for (const [roles, count] of overlaps) {
    const [a, b] = roles.split("+") as [string, string]
    const what = a === b ? `${ROLE_NAMES[a] ?? a}s overlap each other` : `${ROLE_NAMES[a] ?? a}s overlap ${ROLE_NAMES[b] ?? b}s`
    warn(`${count} pair(s) of ${what}.`, OVERLAP_FIX[a] ?? OVERLAP_FIX[b])
  }

  const clipped = texts.filter((_, i) => boxes[i]!.some(([x, y]) => x < -1 || y < -1 || x > scene.width + 1 || y > scene.height + 1))
  if (clipped.length) {
    warn(`${clipped.length} label(s) run past the canvas edge, e.g. "${clipped[0]!.text}".`, 'Raise "width"/"height" or shorten labels.')
  }

  const markColors = new Set<string>()
  for (const n of scene.nodes) {
    if (n.role !== "mark") continue
    const c =
      n.kind === "path"
        ? n.fill?.startsWith("url(")
          ? n.stroke
          : (n.fill ?? n.stroke)
        : n.kind === "circle" || n.kind === "rect"
          ? n.fill
          : undefined
    if (c) markColors.add(c)
  }
  // Flame frames sit close to the background on purpose; their labels carry the contrast.
  if (spec.type === "flamegraph") markColors.clear()
  for (const c of markColors) {
    const ratio = contrast(c, scene.background)
    if (ratio !== null && ratio < 1.6) {
      warn(
        `Color ${c} is nearly invisible on background ${scene.background} (contrast ${ratio.toFixed(2)}:1).`,
        "Pick a darker or lighter palette color.",
      )
    }
  }
  for (const key of ["foreground", "muted"] as const) {
    const ratio = contrast(theme[key], theme.background)
    if (ratio !== null && ratio < (key === "foreground" ? 4.5 : 3)) {
      warn(`Theme "${key}" text has low contrast on the background (${ratio.toFixed(2)}:1).`, `Raise the contrast of theme.${key}.`)
    }
  }

  const seriesNames = new Set(scene.nodes.filter((n) => n.role === "mark" && n.series !== undefined).map((n) => n.series))
  if (spec.type === "donut" || spec.type === "pie") {
    if (seriesNames.size > 7)
      warn(`${seriesNames.size} slices are hard to compare.`, 'Group small slices into "Other", or use type "bar" with "horizontal": true.')
  } else if (seriesNames.size > 8) {
    warn(`${seriesNames.size} series are hard to tell apart.`, "Show the top series and group the rest, or split into several charts.")
  }
  if (seriesNames.size > theme.palette.length) {
    warn(
      `${seriesNames.size} series but only ${theme.palette.length} palette colors, so colors repeat.`,
      "Add colors to theme.palette or reduce series.",
    )
  }

  const categories = new Set((spec.data ?? []).map((r) => String(r[spec.x!] ?? ""))).size
  if (spec.type === "bar" && categories > 40) warn(`${categories} bars are too dense to read.`, 'Aggregate the data, or use type "line".')
  if ((spec.type === "line" || spec.type === "area") && categories < 2)
    warn("A line needs at least 2 points.", 'Use type "bar" for a single value.')

  return issues
}

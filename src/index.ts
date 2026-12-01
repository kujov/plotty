import { bench } from "./charts/bench"
import { cartesian } from "./charts/cartesian"
import { flamegraph } from "./charts/flame"
import { histogram } from "./charts/histogram"
import { radial } from "./charts/radial"
import { scatter } from "./charts/scatter"
import { timeline } from "./charts/timeline"
import { lint } from "./lint"
import { toPng } from "./render/png"
import { toSvg } from "./render/svg"
import type { Scene } from "./scene"
import type { ChartSpec, Issue } from "./spec"
import { resolveTheme } from "./theme"
import { validate } from "./validate"

export type RenderResult = { ok: true; svg: string; scene: Scene; issues: Issue[] } | { ok: false; issues: Issue[] }

/** Validate, lay out, lint and render a spec to SVG. Never throws on bad specs. */
export function render(input: unknown): RenderResult {
  const issues = validate(input)
  if (issues.some((i) => i.severity === "error")) return { ok: false, issues }

  const spec = input as ChartSpec
  const theme = resolveTheme(spec.theme)
  const width = spec.width ?? 720
  const scene = build(spec, theme, width)
  issues.push(...lint(scene, spec, theme))
  return { ok: true, svg: toSvg(scene), scene, issues }
}

/** Flamegraph, bench and timeline size their height to their rows unless `height` is set. */
function build(spec: ChartSpec, theme: ReturnType<typeof resolveTheme>, width: number): Scene {
  switch (spec.type) {
    case "flamegraph":
      return flamegraph(spec, theme, width, spec.height)
    case "bench":
      return bench(spec, theme, width, spec.height)
    case "timeline":
      return timeline(spec, theme, width, spec.height)
    case "histogram":
      return histogram(spec, theme, width, spec.height ?? 420)
    case "scatter":
      return scatter(spec, theme, width, spec.height ?? 440)
    case "donut":
    case "pie":
      return radial(spec, theme, width, spec.height ?? 400)
    default:
      return cartesian(spec, theme, width, spec.height ?? 440)
  }
}

export function formatIssues(issues: Issue[]): string {
  if (issues.length === 0) return "No issues."
  return issues
    .map((i) => `${i.severity === "error" ? "error" : "warn"} ${i.path || "spec"}: ${i.message}${i.fix ? ` Fix: ${i.fix}` : ""}`)
    .join("\n")
}

export { type Profile, parseProfile } from "./profile"
export type { ChartSpec, ChartType, Issue, NumberFormat } from "./spec"
export { THEME_NAMES, type Theme, type ThemeName, themes } from "./theme"
export { lint, resolveTheme, toPng, toSvg, validate }

import { cartesian } from "./charts/cartesian"
import { radial } from "./charts/radial"
import { scatter } from "./charts/scatter"
import { lint } from "./lint"
import { toPng } from "./render/png"
import { toSvg } from "./render/svg"
import type { Scene } from "./scene"
import type { ChartSpec, Issue } from "./spec"
import { resolveTheme } from "./theme"
import { validate } from "./validate"

export type RenderResult =
  | { ok: true; svg: string; scene: Scene; issues: Issue[] }
  | { ok: false; issues: Issue[] }

/** Validate, lay out, lint and render a spec to SVG. Never throws on bad specs. */
export function render(input: unknown): RenderResult {
  const issues = validate(input)
  if (issues.some((i) => i.severity === "error")) return { ok: false, issues }

  const spec = input as ChartSpec
  const theme = resolveTheme(spec.theme)
  const width = spec.width ?? 720
  const height = spec.height ?? (spec.type === "donut" || spec.type === "pie" ? 400 : 440)
  const build = spec.type === "scatter" ? scatter : spec.type === "donut" || spec.type === "pie" ? radial : cartesian
  const scene = build(spec, theme, width, height)
  issues.push(...lint(scene, spec, theme))
  return { ok: true, svg: toSvg(scene), scene, issues }
}

export function formatIssues(issues: Issue[]): string {
  if (issues.length === 0) return "No issues."
  return issues
    .map((i) => `${i.severity === "error" ? "error" : "warn"} ${i.path || "spec"}: ${i.message}${i.fix ? ` Fix: ${i.fix}` : ""}`)
    .join("\n")
}

export { toPng, toSvg, validate, lint, resolveTheme }
export { themes, THEME_NAMES, type Theme, type ThemeName } from "./theme"
export type { ChartSpec, ChartType, Issue, NumberFormat } from "./spec"

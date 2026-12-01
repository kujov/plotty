import type { Theme, ThemeName } from "./theme"

export const CHART_TYPES = ["bar", "line", "area", "scatter", "donut", "pie"] as const
export type ChartType = (typeof CHART_TYPES)[number]

export const NUMBER_FORMATS = ["auto", "number", "compact", "percent", "currency"] as const
export type NumberFormat = (typeof NUMBER_FORMATS)[number]

export type Row = Record<string, unknown>

export interface ThemeOverride extends Partial<Theme> {
  base?: ThemeName
}

export const CURVES = ["linear", "smooth", "step"] as const
export type Curve = (typeof CURVES)[number]

export interface Kpi {
  value: number | string
  /** Muted text after the number, e.g. "ms". */
  unit?: string
  /** Muted text above the number. */
  label?: string
  /** Change, e.g. "-32%". Leading "-" or "+" sets the arrow. */
  delta?: string
  /** Whether a falling number is good, e.g. latency. Colors the delta. Default false. */
  lowerIsBetter?: boolean
  /** Muted text under the number. */
  caption?: string
}

export interface Rule {
  /** Value on the value axis, or "mean" of all values. */
  y: number | "mean"
  label?: string
}

export interface ChartSpec {
  type: ChartType
  data: Row[]
  /** Category column (bar, line, area, donut, pie) or numeric x column (scatter). */
  x: string
  /** One value column, or several for wide data (one series each). */
  y: string | string[]
  /** Long data: column whose values split `y` into series. */
  series?: string
  /** Scatter only: numeric column mapped to point size. */
  size?: string
  /** Small muted line above the title. */
  eyebrow?: string
  title?: string
  subtitle?: string
  /** Headline number above the chart. */
  kpi?: Kpi
  /** Reference lines across the value axis, e.g. an SLO or the mean. */
  rules?: Rule[]
  /** Category to draw in the accent color. Other bars turn neutral. */
  highlight?: string
  /** Line and area interpolation. Default "linear". */
  curve?: Curve
  theme?: ThemeName | ThemeOverride
  width?: number
  height?: number
  stacked?: boolean
  horizontal?: boolean
  /** Show values on bars. Defaults to on for a single series with few bars. */
  labels?: boolean
  format?: NumberFormat
  xFormat?: NumberFormat
}

export const SPEC_KEYS = [
  "type",
  "data",
  "x",
  "y",
  "series",
  "size",
  "eyebrow",
  "title",
  "subtitle",
  "kpi",
  "rules",
  "highlight",
  "curve",
  "theme",
  "width",
  "height",
  "stacked",
  "horizontal",
  "labels",
  "format",
  "xFormat",
] as const

export interface Issue {
  severity: "error" | "warning"
  /** JSON path into the spec, e.g. `y[1]`, or `render` for layout findings. */
  path: string
  message: string
  fix?: string
}

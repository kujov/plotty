import type { Theme, ThemeName } from "./theme"

export const DATA_TYPES = ["bar", "line", "area", "scatter", "donut", "pie"] as const
export const PERF_TYPES = ["flamegraph", "bench", "histogram", "timeline"] as const
export const CHART_TYPES = [...DATA_TYPES, ...PERF_TYPES] as const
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
  data?: Row[]
  /**
   * Category column (bar, line, area, donut, pie), numeric x column (scatter), benchmark name (bench),
   * sample column (histogram) or span name (timeline).
   */
  x?: string
  /** Value column(s). bench: [baseline, candidate]. timeline: [start, end]. */
  y?: string | string[]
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
  /** Category to draw in the accent color; other bars turn neutral. Scatter: a series to draw larger, with a halo. */
  highlight?: string
  /** Line and area interpolation. Default "linear". */
  curve?: Curve
  /** flamegraph: folded stacks text, speedscope JSON or a V8 .cpuprofile. */
  profile?: string | Record<string, unknown>
  /** flamegraph: a second profile to diff against. Turns the chart into a diff flamegraph. */
  baseline?: string | Record<string, unknown>
  /** CLI and MCP only: read `profile` from this file. */
  profilePath?: string
  /** CLI and MCP only: read `baseline` from this file. */
  baselinePath?: string
  /** flamegraph diff: compare shares of each profile's total instead of absolute self time. */
  normalize?: boolean
  /** flamegraph: frame name to zoom into. */
  focus?: string
  /** flamegraph: root at the top instead of the bottom. */
  icicle?: boolean
  /** bench: columns with ± error for each `y` column. */
  error?: string | string[]
  /** bench: whether a smaller value is the improvement. Default true. */
  lowerIsBetter?: boolean
  /** histogram: bin count. Default picks from the sample count. */
  bins?: number
  /** histogram: percentile lines. Default [50, 95, 99]. */
  percentiles?: number[]
  theme?: ThemeName | ThemeOverride
  width?: number
  height?: number
  stacked?: boolean
  horizontal?: boolean
  /** bar: "category" gives each bar its own palette color. Single-series bars only. Default "series". */
  colorBy?: "series" | "category"
  /** Show the series legend. Default true when there is more than one series. */
  legend?: boolean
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
  "profile",
  "baseline",
  "profilePath",
  "baselinePath",
  "normalize",
  "focus",
  "icicle",
  "error",
  "lowerIsBetter",
  "bins",
  "percentiles",
  "theme",
  "width",
  "height",
  "stacked",
  "horizontal",
  "labels",
  "legend",
  "colorBy",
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

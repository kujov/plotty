import type { Theme, ThemeName } from "./theme"

export const CHART_TYPES = ["bar", "line", "area", "scatter", "donut", "pie"] as const
export type ChartType = (typeof CHART_TYPES)[number]

export const NUMBER_FORMATS = ["auto", "number", "compact", "percent", "currency"] as const
export type NumberFormat = (typeof NUMBER_FORMATS)[number]

export type Row = Record<string, unknown>

export interface ThemeOverride extends Partial<Theme> {
  base?: ThemeName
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
  title?: string
  subtitle?: string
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
  "title",
  "subtitle",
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

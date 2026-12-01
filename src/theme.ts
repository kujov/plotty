import { oklch, scaleHex } from "./color"
import type { ScaleName, Step } from "./scales"
import type { FontName } from "./text"

const L = (name: ScaleName, n: Step) => scaleHex(name, n, "light")
const D = (name: ScaleName, n: Step) => scaleHex(name, n, "dark")
/** Series order: accent, a quiet gray for "before" or "other", then hues far apart from their neighbors. */
const SERIES: ScaleName[] = ["blue", "slate", "orange", "green", "purple", "pink", "cyan", "amber", "red", "teal"]

export interface Theme {
  /** Card fill. */
  background: string
  /** Card outline. Empty string draws none. */
  border: string
  /** Card corner radius. Corners outside it stay transparent. */
  cardRadius: number
  /** Titles, values, reference lines. */
  foreground: string
  /** Axis labels, subtitle, legend text. */
  muted: string
  grid: string
  /** SVG dash pattern for grid lines, e.g. "1 4". Empty string draws solid lines. */
  gridDash: string
  /** Zero baseline. */
  axis: string
  /** Bars that are not highlighted. */
  neutral: string
  /** Series colors. The first one is the accent. */
  palette: string[]
  /** Bar beside the title. Empty string draws none. */
  titleMark: string
  /** Delta color when the change is good. */
  positive: string
  /** Delta color when the change is bad. */
  negative: string
  font: FontName
  fontSize: number
  titleSize: number
  titleWeight: number
  kpiSize: number
  /** Corner radius for bars. 0 also makes legend swatches square. */
  radius: number
  padding: number
  lineWidth: number
  /** Fill every series after the first with diagonal hatching instead of solid color. */
  hatch: boolean
  /** Side for value-axis labels. */
  yAxis: "left" | "right" | "none"
}

// Soft card, one blue accent, labels on the right.
// oklch.fyi scales: solids at step 9, borders and grid at 4 to 8, text at 11 and 12.
const light: Theme = {
  background: "#FFFFFF",
  border: L("slate", 6),
  cardRadius: 16,
  foreground: L("slate", 12),
  muted: L("slate", 11),
  grid: L("slate", 4),
  gridDash: "",
  axis: L("slate", 7),
  neutral: L("slate", 8),
  palette: SERIES.map((name) => L(name, 9)),
  titleMark: "",
  positive: L("green", 11),
  negative: L("red", 11),
  font: "sans",
  fontSize: 12,
  titleSize: 15,
  titleWeight: 500,
  kpiSize: 36,
  radius: 3,
  padding: 24,
  lineWidth: 1.75,
  hatch: false,
  yAxis: "right",
}

const dark: Theme = {
  ...light,
  background: D("gray", 2),
  border: D("gray", 4),
  foreground: D("gray", 12),
  muted: D("slate", 10),
  grid: D("gray", 3),
  axis: D("gray", 6),
  neutral: D("gray", 7),
  palette: SERIES.map((name) => D(name, 9)),
  positive: D("green", 11),
  negative: D("red", 11),
}

// Pure black, large title, dotted grid, indigo.
const midnight: Theme = {
  ...dark,
  background: "#000000",
  border: "#1C1C1F",
  cardRadius: 20,
  foreground: "#F7F8F8",
  muted: "#8A8F98",
  grid: "#2A2B30",
  gridDash: "1 4",
  axis: "#3A3B40",
  neutral: "#34353D",
  palette: ["indigo", ...SERIES.filter((n) => n !== "blue")].map((name) => D(name as ScaleName, 10)),
  titleSize: 26,
  padding: 32,
  lineWidth: 1.5,
}

// Hairline frame, mono type, square marks, hatching, one hot accent.
const terminal: Theme = {
  ...dark,
  background: "#111111",
  border: "#2B2B2B",
  cardRadius: 0,
  foreground: "#FAFAFA",
  muted: "#8A8A8A",
  grid: "#262626",
  gridDash: "2 3",
  axis: "#414141",
  neutral: "#414141",
  palette: ["#F35815", "#E1E1E1", "#1E9DE7", "#A18BF5", "#40D763", "#FBCA00", "#FC9C66", "#73C7F9"],
  titleMark: "#F35815",
  positive: "#40D763",
  negative: "#FF6B5A",
  font: "mono",
  fontSize: 11,
  titleSize: 14,
  titleWeight: 600,
  kpiSize: 32,
  radius: 0,
  lineWidth: 1.5,
  hatch: true,
  yAxis: "left",
}

// Warm paper, no card outline.
const paper: Theme = {
  ...light,
  background: "#FBF8F3",
  border: "",
  cardRadius: 0,
  foreground: "#2B2722",
  muted: "#857D72",
  grid: "#ECE6DC",
  axis: "#CFC6B8",
  neutral: "#D9D0C3",
  palette: ["#C8553D", "#2F6690", "#588157", "#D4A017", "#6D597A", "#3A7D7C", "#B56576", "#8D6E63"],
  titleSize: 18,
  titleWeight: 600,
  padding: 28,
  yAxis: "left",
}

// oklch.fyi's signature set: nine hues at one lightness and chroma, oklch(0.8 0.193 h), on near-black.
const vivid = (h: number) => oklch(0.8, 0.193, h).toUpperCase()
const spectrum: Theme = {
  ...dark,
  background: D("gray", 1),
  border: D("gray", 4),
  cardRadius: 20,
  foreground: D("gray", 12),
  muted: D("gray", 10),
  grid: D("gray", 4),
  gridDash: "1 4",
  axis: D("gray", 6),
  neutral: D("gray", 6),
  palette: [254.9, 60, 140, 280, 0, 220, 100, 20, 180].map(vivid),
  positive: vivid(140),
  negative: vivid(20),
  titleSize: 16,
  kpiSize: 40,
  radius: 8,
  padding: 28,
  lineWidth: 2.5,
}

export const themes = { light, dark, midnight, terminal, paper, spectrum } satisfies Record<string, Theme>
export type ThemeName = keyof typeof themes
export const THEME_NAMES = Object.keys(themes) as ThemeName[]
export const THEME_KEYS = Object.keys(light) as (keyof Theme)[]

export function resolveTheme(t?: ThemeName | (Partial<Theme> & { base?: ThemeName })): Theme {
  if (!t) return light
  if (typeof t === "string") return themes[t] ?? light
  const { base, ...rest } = t
  const merged = { ...themes[base ?? "light"], ...rest }
  if (!merged.palette?.length) merged.palette = themes[base ?? "light"].palette
  return merged
}

/** True when the card is dark, for picking fill strengths. */
export function isDark(theme: Theme): boolean {
  const m = /^#([0-9a-f]{6})$/i.exec(theme.background)
  if (!m) return false
  const n = parseInt(m[1]!, 16)
  return ((n >> 16) & 255) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114 < 128
}

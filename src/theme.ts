import type { FontName } from "./text"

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
const light: Theme = {
  background: "#FFFFFF",
  border: "#E7E7EA",
  cardRadius: 16,
  foreground: "#18181B",
  muted: "#71717A",
  grid: "#EFEFF1",
  gridDash: "",
  axis: "#D4D4D8",
  neutral: "#C4C4CB",
  // OKLCH-even: every hue at the same perceived lightness, gray second for "before" or "other".
  palette: ["#4C7DD9", "#9C9CA6", "#DF6A55", "#1A9951", "#AF5BAD", "#A67700", "#0097AA", "#C8536F"],
  titleMark: "",
  positive: "#16A34A",
  negative: "#DC2626",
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
  background: "#18181A",
  border: "#2A2A2D",
  foreground: "#F4F4F5",
  muted: "#8B8B92",
  grid: "#27272A",
  axis: "#3F3F46",
  neutral: "#52525B",
  palette: ["#83B0FF", "#8B8B92", "#F8907C", "#6BC987", "#DD92DB", "#D7A94F", "#00C8D8", "#F68CA1"],
  positive: "#4ADE80",
  negative: "#F87171",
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
  palette: ["#7C80F4", "#8A8F98", "#4EA7FC", "#C49BF7", "#4CB782", "#F2994A", "#EB5757", "#F2C94C"],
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

export const themes = { light, dark, midnight, terminal, paper } satisfies Record<string, Theme>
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

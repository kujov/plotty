export interface Theme {
  background: string
  /** Titles and value labels. */
  foreground: string
  /** Axis labels, subtitle, legend text. */
  muted: string
  grid: string
  /** Zero baseline. */
  axis: string
  palette: string[]
  fontFamily: string
  fontSize: number
  titleSize: number
  /** Corner radius for bars and legend swatches. */
  radius: number
  padding: number
  lineWidth: number
}

// Inter ships in fonts/ and is what layout measures. Other families need their own font files.
const FONT = "Inter, 'Helvetica Neue', Arial, sans-serif"

const light: Theme = {
  background: "#FFFFFF",
  foreground: "#16181D",
  muted: "#6B7280",
  grid: "#ECEEF1",
  axis: "#C4C9D0",
  palette: ["#4C6EF5", "#F76707", "#0CA678", "#E03131", "#7048E8", "#1098AD", "#D6336C", "#66A80F"],
  fontFamily: FONT,
  fontSize: 12,
  titleSize: 18,
  radius: 4,
  padding: 28,
  lineWidth: 2.25,
}

const dark: Theme = {
  ...light,
  background: "#0F1115",
  foreground: "#E9ECEF",
  muted: "#8B929C",
  grid: "#1F232A",
  axis: "#3A3F48",
  palette: ["#748FFC", "#FFA94D", "#38D9A9", "#FF8787", "#B197FC", "#3BC9DB", "#F783AC", "#A9E34B"],
}

const paper: Theme = {
  ...light,
  background: "#FBF8F3",
  foreground: "#2B2722",
  muted: "#857D72",
  grid: "#ECE6DC",
  axis: "#CFC6B8",
  palette: ["#C8553D", "#2F6690", "#588157", "#D4A017", "#6D597A", "#3A7D7C", "#B56576", "#8D6E63"],
  radius: 2,
}

export const themes = { light, dark, paper } satisfies Record<string, Theme>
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

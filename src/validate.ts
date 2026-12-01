import { num, yColumns } from "./data"
import { CHART_TYPES, type ChartSpec, type Issue, NUMBER_FORMATS, SPEC_KEYS } from "./spec"
import { THEME_KEYS, THEME_NAMES } from "./theme"

function distance(a: string, b: string): number {
  a = a.toLowerCase()
  b = b.toLowerCase()
  const row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0]!
    row[0] = i
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j]!
      row[j] = Math.min(row[j]! + 1, row[j - 1]! + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1))
      prev = tmp
    }
  }
  return row[b.length]!
}

export function suggest(input: string, options: readonly string[]): string | undefined {
  let best: string | undefined
  let bestD = Infinity
  for (const o of options) {
    const d = distance(input, o)
    if (d < bestD) [best, bestD] = [o, d]
  }
  return best !== undefined && bestD <= Math.max(2, Math.floor(input.length / 3)) ? best : undefined
}

const list = (xs: readonly string[]) => xs.map((x) => `"${x}"`).join(", ")

const COLOR_TOKENS = ["background", "foreground", "muted", "grid", "axis"] as const
const NUMBER_TOKENS: Record<string, [number, number]> = {
  fontSize: [6, 48],
  titleSize: [8, 96],
  radius: [0, 32],
  padding: [0, 200],
  lineWidth: [0.5, 12],
}

/** Hex, rgb()/rgba()/hsl()/hsla() with plain numbers, or a named color. Nothing that can break out of an attribute. */
export function isColor(v: unknown): boolean {
  if (typeof v !== "string") return false
  return (
    /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(v) || /^(?:rgba?|hsla?)\(\s*[\d.%\s,/+-]+\)$/i.test(v) || /^[a-z]{3,20}$/i.test(v)
  )
}

/** Checks a spec. Errors block rendering; warnings do not. */
export function validate(input: unknown): Issue[] {
  const issues: Issue[] = []
  const err = (path: string, message: string, fix?: string) => issues.push({ severity: "error", path, message, fix })
  const warn = (path: string, message: string, fix?: string) => issues.push({ severity: "warning", path, message, fix })

  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    err("", "Spec must be a JSON object.", 'Send e.g. {"type":"bar","data":[...],"x":"month","y":"sales"}.')
    return issues
  }
  const spec = input as Record<string, unknown>

  for (const key of Object.keys(spec)) {
    if ((SPEC_KEYS as readonly string[]).includes(key)) continue
    if (/^(colou?rs?|palette)$/i.test(key)) {
      warn(key, `Unknown key "${key}" is ignored.`, 'Set colors with "theme": {"palette": ["#4C6EF5", ...]}.')
      continue
    }
    const s = suggest(key, SPEC_KEYS)
    warn(key, `Unknown key "${key}" is ignored.`, s ? `Did you mean "${s}"?` : `Known keys: ${list(SPEC_KEYS)}.`)
  }

  const type = spec.type
  if (typeof type !== "string" || !(CHART_TYPES as readonly string[]).includes(type)) {
    const s = typeof type === "string" ? suggest(type, CHART_TYPES) : undefined
    err("type", `"type" must be one of ${list(CHART_TYPES)}.`, s ? `Did you mean "${s}"?` : undefined)
  }

  const data = spec.data
  if (!Array.isArray(data) || data.length === 0) {
    err("data", '"data" must be a non-empty array of row objects.', 'Example: [{"month":"Jan","sales":120}].')
    return issues
  }
  if (!data.every((r) => typeof r === "object" && r !== null && !Array.isArray(r))) {
    err("data", 'Every item in "data" must be an object.', 'Use rows like {"month":"Jan","sales":120}, not arrays or numbers.')
    return issues
  }
  const rows = data as Record<string, unknown>[]
  const columns = [...new Set(rows.flatMap((r) => Object.keys(r)))]

  const checkColumn = (path: string, value: unknown, numeric: boolean) => {
    if (typeof value !== "string" || value === "") {
      err(path, `"${path}" must be a column name.`, `Columns in data: ${list(columns)}.`)
      return
    }
    if (!columns.includes(value)) {
      const s = suggest(value, columns)
      err(path, `Column "${value}" is not in data.`, s ? `Did you mean "${s}"?` : `Columns in data: ${list(columns)}.`)
      return
    }
    if (!numeric) return
    const values = rows.map((r) => r[value]).filter((v) => v !== null && v !== undefined && v !== "")
    const bad = values.filter((v) => num(v) === null)
    if (bad.length) {
      err(
        path,
        `Column "${value}" has ${bad.length} non-numeric value(s), e.g. ${JSON.stringify(bad[0])}.`,
        "Send numbers, or null for missing values.",
      )
    } else if (values.some((v) => typeof v === "string")) {
      warn(path, `Column "${value}" holds numbers as strings. They were converted.`, "Send plain numbers.")
    }
  }

  checkColumn("x", spec.x, type === "scatter")

  if (Array.isArray(spec.y)) {
    if (spec.y.length === 0) err("y", '"y" must not be empty.')
    spec.y.forEach((col, i) => {
      checkColumn(`y[${i}]`, col, true)
    })
  } else {
    checkColumn("y", spec.y, true)
  }

  if (spec.series !== undefined) {
    checkColumn("series", spec.series, false)
    if (Array.isArray(spec.y) && spec.y.length > 1) {
      err("series", '"series" needs a single "y" column.', 'Use "series" for long data, or a "y" list for wide data, not both.')
    }
  }

  if (spec.size !== undefined) {
    if (type !== "scatter") warn("size", '"size" only applies to scatter charts.')
    else checkColumn("size", spec.size, true)
  }

  if (type === "donut" || type === "pie") {
    if (spec.series !== undefined || (Array.isArray(spec.y) && spec.y.length > 1)) {
      err("y", `A ${type} chart shows one value column.`, 'Set "y" to one column and remove "series".')
    } else if (issues.every((i) => i.severity !== "error")) {
      const neg = rows.some((r) => (num(r[yColumns(spec as unknown as ChartSpec)[0]!]) ?? 0) < 0)
      if (neg) err("y", `A ${type} chart cannot show negative values.`, 'Use type "bar" instead.')
    }
  }

  for (const key of ["width", "height"] as const) {
    const v = spec[key]
    if (v === undefined) continue
    if (typeof v !== "number" || v < 200 || v > 4000) err(key, `"${key}" must be a number from 200 to 4000.`)
  }

  for (const key of ["stacked", "horizontal", "labels"] as const) {
    if (spec[key] !== undefined && typeof spec[key] !== "boolean") err(key, `"${key}" must be true or false.`)
  }
  if (spec.stacked && !["bar", "area"].includes(type as string)) warn("stacked", '"stacked" only applies to bar and area charts.')
  if (spec.horizontal && type !== "bar") warn("horizontal", '"horizontal" only applies to bar charts.')

  for (const key of ["format", "xFormat"] as const) {
    const v = spec[key]
    if (v === undefined) continue
    if (typeof v !== "string" || !(NUMBER_FORMATS as readonly string[]).includes(v)) {
      const s = typeof v === "string" ? suggest(v, NUMBER_FORMATS) : undefined
      err(key, `"${key}" must be one of ${list(NUMBER_FORMATS)}.`, s ? `Did you mean "${s}"?` : undefined)
    }
  }

  for (const key of ["title", "subtitle"] as const) {
    if (spec[key] !== undefined && typeof spec[key] !== "string") err(key, `"${key}" must be a string.`)
  }

  const theme = spec.theme
  if (typeof theme === "string") {
    if (!(THEME_NAMES as string[]).includes(theme)) {
      const s = suggest(theme, THEME_NAMES)
      err("theme", `Unknown theme "${theme}".`, s ? `Did you mean "${s}"?` : `Themes: ${list(THEME_NAMES)}, or an object of tokens.`)
    }
  } else if (typeof theme === "object" && theme !== null) {
    const allowed = ["base", ...THEME_KEYS]
    for (const key of Object.keys(theme)) {
      if (allowed.includes(key)) continue
      const s = suggest(key, allowed)
      warn(`theme.${key}`, `Unknown theme token "${key}" is ignored.`, s ? `Did you mean "${s}"?` : `Tokens: ${list(allowed)}.`)
    }
    const t = theme as Record<string, unknown>
    if (t.base !== undefined && !(THEME_NAMES as unknown[]).includes(t.base))
      err("theme.base", `"base" must be one of ${list(THEME_NAMES)}.`)
    if (t.palette !== undefined && (!Array.isArray(t.palette) || t.palette.length === 0 || !t.palette.every(isColor))) {
      err("theme.palette", '"palette" must be a non-empty list of colors.', 'Example: ["#4C6EF5", "#F76707"].')
    }
    for (const key of COLOR_TOKENS) {
      if (t[key] !== undefined && !isColor(t[key]))
        err(`theme.${key}`, `"${key}" must be a color.`, 'Use hex like "#1F2937", rgb(), hsl() or a color name.')
    }
    for (const [key, [lo, hi]] of Object.entries(NUMBER_TOKENS)) {
      const v = t[key]
      if (v !== undefined && (typeof v !== "number" || !Number.isFinite(v) || v < lo || v > hi)) {
        err(`theme.${key}`, `"${key}" must be a number from ${lo} to ${hi}.`)
      }
    }
    if (t.fontFamily !== undefined && (typeof t.fontFamily !== "string" || !/^[\w\s,'"-]{1,200}$/.test(t.fontFamily))) {
      err("theme.fontFamily", '"fontFamily" must be a CSS font list.', `Example: "Inter, Arial, sans-serif".`)
    }
  } else if (theme !== undefined) {
    err("theme", `"theme" must be a name (${list(THEME_NAMES)}) or an object of tokens.`)
  }

  return issues
}

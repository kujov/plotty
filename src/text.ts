import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import opentype from "opentype.js"

// Layout measures text with the same font files the PNG renderer draws with,
// so lint sees the exact boxes that end up on the image.
const FAMILIES = {
  sans: { name: "Inter", files: { 400: "Inter-Regular.ttf", 500: "Inter-Medium.ttf", 600: "Inter-SemiBold.ttf" } },
  mono: { name: "Geist Mono", files: { 400: "GeistMono-Regular.ttf", 500: "GeistMono-Medium.ttf", 600: "GeistMono-SemiBold.ttf" } },
} as const

export type FontName = keyof typeof FAMILIES
export const FONT_NAMES = Object.keys(FAMILIES) as FontName[]
type Weight = 400 | 500 | 600

const fontPath = (file: string) => fileURLToPath(new URL(`../fonts/${file}`, import.meta.url))

export const FONT_FILES = Object.values(FAMILIES).flatMap((f) => Object.values(f.files).map(fontPath))

/** CSS font-family list for a bundled font, with system fallbacks for SVGs viewed elsewhere. */
export const fontFamily = (font: FontName) =>
  font === "mono" ? "'Geist Mono', ui-monospace, SFMono-Regular, Menlo, monospace" : "Inter, 'Helvetica Neue', Arial, sans-serif"

const fonts = new Map<string, opentype.Font>()
function load(font: FontName, weight: Weight): opentype.Font {
  const key = `${font}${weight}`
  let f = fonts.get(key)
  if (!f) {
    const buf = readFileSync(fontPath(FAMILIES[font].files[weight]))
    f = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength))
    fonts.set(key, f)
  }
  return f
}

const nearest = (w = 400): Weight => (w >= 600 ? 600 : w >= 500 ? 500 : 400)

const cache = new Map<string, number>()

/** Advance width in px of `text` at `size`, kerning included. */
export function measure(text: string, size: number, weight?: number, font: FontName = "sans"): number {
  const w = nearest(weight)
  const key = `${font}${w}|${text}`
  let em = cache.get(key)
  if (em === undefined) {
    // Glyph advances plus kerning. Skips opentype.js shaping, which throws on Inter's GSUB.
    const ft = load(font, w)
    let units = 0
    let prev: opentype.Glyph | undefined
    for (const ch of text) {
      const g = ft.charToGlyph(ch)
      units += (g.advanceWidth ?? 0) + (prev ? ft.getKerningValue(prev, g) : 0)
      prev = g
    }
    em = units / ft.unitsPerEm
    cache.set(key, em)
  }
  return em * size
}

export function truncate(text: string, size: number, maxWidth: number, weight?: number, font: FontName = "sans"): string {
  if (measure(text, size, weight, font) <= maxWidth) return text
  let out = text
  while (out.length > 1 && measure(`${out}…`, size, weight, font) > maxWidth) out = out.slice(0, -1)
  return `${out.trimEnd()}…`
}

/** measure and truncate bound to one font, for chart code that only uses the theme's font. */
export function typeface(font: FontName) {
  return {
    measure: (text: string, size: number, weight?: number) => measure(text, size, weight, font),
    truncate: (text: string, size: number, maxWidth: number, weight?: number) => truncate(text, size, maxWidth, weight, font),
  }
}

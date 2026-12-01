import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import opentype from "opentype.js"

// Layout measures text with the same Inter files the PNG renderer draws with,
// so lint sees the exact boxes that end up on the image.
const WEIGHTS = { 400: "Inter-Regular.ttf", 500: "Inter-Medium.ttf", 600: "Inter-SemiBold.ttf" } as const
export type Weight = keyof typeof WEIGHTS

export const FONT_FILES = Object.values(WEIGHTS).map((file) => fileURLToPath(new URL(`../fonts/${file}`, import.meta.url)))

const fonts = new Map<Weight, opentype.Font>()
function font(weight: Weight): opentype.Font {
  let f = fonts.get(weight)
  if (!f) {
    const buf = readFileSync(fileURLToPath(new URL(`../fonts/${WEIGHTS[weight]}`, import.meta.url)))
    f = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength))
    fonts.set(weight, f)
  }
  return f
}

const nearest = (w = 400): Weight => (w >= 600 ? 600 : w >= 500 ? 500 : 400)

const cache = new Map<string, number>()

/** Advance width in px of `text` at `size`, kerning included. */
export function measure(text: string, size: number, weight?: number): number {
  const w = nearest(weight)
  const key = `${w}|${text}`
  let em = cache.get(key)
  if (em === undefined) {
    // Glyph advances plus kerning. Skips opentype.js shaping, which throws on Inter's GSUB.
    const ft = font(w)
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

export function truncate(text: string, size: number, maxWidth: number, weight?: number): string {
  if (measure(text, size, weight) <= maxWidth) return text
  let out = text
  while (out.length > 1 && measure(`${out}…`, size, weight) > maxWidth) out = out.slice(0, -1)
  return `${out.trimEnd()}…`
}

// Renders the wordmark to docs/img/logo-light.png and docs/img/logo-dark.png.
// The word sits on a series drawn in the same ink: flat sampled data that breaks out into one
// data point, the only color in the mark. Vermilion, oklch(0.68 0.2 35) on dark, 0.6 on light.
import { writeFileSync } from "node:fs"
import { join } from "node:path"
import { curvePath, type Pt } from "../src/charts/common"
import { toPng } from "../src/index"
import { measure } from "../src/text"

const W = 760
const H = 260
const SIZE = 132
const TRACK = -0.045 * SIZE
const WORD = "plotty"

const textW = measure(WORD, SIZE, 600) + TRACK * (WORD.length - 1)
const dotGap = 78
const x0 = (W - textW - dotGap) / 2
const base = 150
const lineStart = x0 + 2
const dot = { x: x0 + textW + dotGap - 14, y: base - SIZE * 0.55 }

// Deterministic noise, so the logo only changes when this file does.
let seed = 5
const rand = () => {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}

/** Flat sampled data under the word, then a late climb into the data point. */
function series(): Pt[] {
  seed = 5
  const flatY = base + 40
  const steps = 24
  const pts: Pt[] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const climb = t < 0.8 ? 0 : ((t - 0.8) / 0.2) ** 1.6
    const noise = i > 0 && i < steps ? (rand() - 0.5) * 5 * (1 - climb) : 0
    pts.push([lineStart + (dot.x - lineStart) * t, flatY - climb * (flatY - dot.y) + noise])
  }
  pts[steps] = [dot.x, dot.y]
  return pts
}

function svg(ink: string, accent: string): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">` +
    `<path d="${curvePath(series(), "linear")}" fill="none" stroke="${ink}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>` +
    `<text x="${x0}" y="${base}" font-family="Inter" font-weight="600" font-size="${SIZE}" letter-spacing="${TRACK}" fill="${ink}">${WORD}</text>` +
    `<circle cx="${dot.x}" cy="${dot.y}" r="14" fill="none" stroke="${accent}" stroke-width="2"/>` +
    `<circle cx="${dot.x}" cy="${dot.y}" r="7.5" fill="${accent}"/></svg>`
  )
}

const out = join(import.meta.dir, "..", "docs", "img")
writeFileSync(join(out, "logo-dark.png"), toPng(svg("#F2F2F2", "#FA5D36")))
writeFileSync(join(out, "logo-light.png"), toPng(svg("#111111", "#DD4115")))

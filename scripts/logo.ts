// Renders the logo to docs/img/logo-light.png and docs/img/logo-dark.png: a flat app-icon tile holding
// one gradient line, next to a plain wordmark. Every color comes from oklch.fyi.
import { writeFileSync } from "node:fs"
import { join } from "node:path"
import { curvePath, type Pt } from "../src/charts/common"
import { oklch, scaleHex } from "../src/color"
import { toPng } from "../src/index"
import { measure } from "../src/text"

// oklch.fyi's signature set, oklch(0.8 0.193 h): blue, violet, pink, coral, orange. SVG blends stops in
// sRGB, which goes gray between distant hues, so the gradient gets many stops computed in OKLCH.
const HUES = [254.9, 280, 360, 380, 420]
const vivid = (h: number) => oklch(0.8, 0.193, h % 360)
function stops(n = 16): string {
  return Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1)
    const pos = t * (HUES.length - 1)
    const lo = Math.floor(pos)
    const a = HUES[lo]!
    const b = HUES[Math.min(HUES.length - 1, lo + 1)]!
    return `<stop offset="${t.toFixed(3)}" stop-color="${vivid(a + (b - a) * (pos - lo))}"/>`
  }).join("")
}

const S = 156
const R = 38
const SIZE = 118
const TRACK = -0.04 * SIZE
const GAP = 34
const MARGIN = 24
// Canvas sized to the content, so the mark sits centered wherever the image is centered.
const textW = measure("plotty", SIZE, 600) + TRACK * 5
const W = Math.ceil(MARGIN * 2 + S + GAP + textW)
const H = 204
const tx = MARGIN
const ty = (H - S) / 2

const left = tx + 32
const right = tx + S - 34
const top = ty + 36
const bottom = ty + S - 36
const pts: Pt[] = [
  [0, 0.85],
  [0.34, 0.55],
  [0.62, 0.68],
  [1, 0.05],
].map(([x, y]) => [left + (right - left) * x!, top + (bottom - top) * y!])
const [ex, ey] = pts.at(-1)!

function svg(ink: string): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>` +
    `<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="${left}" y1="0" x2="${right}" y2="0">${stops()}</linearGradient></defs>` +
    `<rect x="${tx + 0.75}" y="${ty + 0.75}" width="${S - 1.5}" height="${S - 1.5}" rx="${R}" fill="${scaleHex("gray", 2, "dark")}" stroke="${scaleHex("gray", 4, "dark")}" stroke-width="1.5"/>` +
    `<path d="${curvePath(pts, "smooth")}" fill="none" stroke="url(#g)" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<circle cx="${ex}" cy="${ey}" r="12" fill="${vivid(60)}"/>` +
    `<text x="${tx + S + GAP}" y="${H / 2 + SIZE * 0.36}" font-family="Inter" font-weight="600" font-size="${SIZE}" letter-spacing="${TRACK}" fill="${ink}">plotty</text></svg>`
  )
}

const out = join(import.meta.dir, "..", "docs", "img")
writeFileSync(join(out, "logo-dark.png"), toPng(svg(scaleHex("gray", 12, "dark"))))
writeFileSync(join(out, "logo-light.png"), toPng(svg("#111111")))

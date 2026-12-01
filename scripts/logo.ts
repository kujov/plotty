// Renders the logo to docs/img/logo-light.png and docs/img/logo-dark.png: an app-icon tile holding a
// small line chart, next to a plain wordmark. The tile is the only color, so it works on any background.
import { writeFileSync } from "node:fs"
import { join } from "node:path"
import { curvePath, type Pt } from "../src/charts/common"
import { oklch } from "../src/color"
import { toPng } from "../src/index"

// SVG blends gradient stops in sRGB, which goes gray between distant hues. Many stops computed in
// OKLCH keep the line vivid from blue through violet and pink to orange.
const HUES = [255, 285, 320, 355, 30, 60]
function stops(n = 18): string {
  return Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1)
    const pos = t * (HUES.length - 1)
    const a = HUES[Math.floor(pos)]!
    const b = HUES[Math.min(HUES.length - 1, Math.floor(pos) + 1)]!
    const d = ((b - a + 540) % 360) - 180
    return `<stop offset="${t.toFixed(3)}" stop-color="${oklch(0.74, 0.18, a + d * (pos - Math.floor(pos)))}"/>`
  }).join("")
}

const W = 820
const H = 240
const S = 156
const R = 38
const tx = 64
const ty = (H - S) / 2
const SIZE = 118
const TRACK = -0.04 * SIZE

const left = tx + 26
const right = tx + S - 30
const top = ty + 30
const bottom = ty + S - 30
const floor = ty + S - 18
const xs = [0, 0.2, 0.38, 0.55, 0.72, 1]
const ys = [0.74, 0.6, 0.68, 0.4, 0.47, 0.1]
const pts: Pt[] = xs.map((x, i) => [left + (right - left) * x, top + (bottom - top) * ys[i]!])
const line = curvePath(pts, "smooth")
const [ex, ey] = pts.at(-1)!

function svg(ink: string): string {
  const grid = [0.33, 0.58, 0.83]
    .map(
      (t) =>
        `<line x1="${tx + 20}" x2="${tx + S - 20}" y1="${ty + S * t}" y2="${ty + S * t}" stroke="#fff" stroke-opacity="0.09" stroke-width="1.5" stroke-dasharray="1.5 5" stroke-linecap="round"/>`,
    )
    .join("")
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>` +
    `<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="${left}" y1="0" x2="${right}" y2="0">${stops()}</linearGradient>` +
    `<linearGradient id="fade" gradientUnits="userSpaceOnUse" x1="0" y1="${top}" x2="0" y2="${floor}"><stop offset="0" stop-color="#fff" stop-opacity="0.42"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>` +
    `<mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="url(#fade)"/></mask>` +
    // Top-lit tile and rim, like a physical app icon.
    `<linearGradient id="tile" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1C1C22"/><stop offset="1" stop-color="#0A0A0D"/></linearGradient>` +
    `<linearGradient id="rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.22"/><stop offset="1" stop-color="#fff" stop-opacity="0.05"/></linearGradient>` +
    `</defs>` +
    `<rect x="${tx}" y="${ty}" width="${S}" height="${S}" rx="${R}" fill="url(#tile)"/>` +
    `<rect x="${tx + 0.75}" y="${ty + 0.75}" width="${S - 1.5}" height="${S - 1.5}" rx="${R - 0.75}" fill="none" stroke="url(#rim)" stroke-width="1.5"/>` +
    grid +
    `<path d="${line}L${right},${floor}L${left},${floor}Z" fill="url(#g)" mask="url(#m)"/>` +
    `<path d="${line}" fill="none" stroke="url(#g)" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<circle cx="${ex}" cy="${ey}" r="11" fill="${oklch(0.78, 0.17, 62)}"/>` +
    `<circle cx="${ex}" cy="${ey}" r="4.5" fill="#fff"/>` +
    `<text x="${tx + S + 34}" y="${H / 2 + SIZE * 0.36}" font-family="Inter" font-weight="600" font-size="${SIZE}" letter-spacing="${TRACK}" fill="${ink}">plotty</text></svg>`
  )
}

const out = join(import.meta.dir, "..", "docs", "img")
writeFileSync(join(out, "logo-dark.png"), toPng(svg("#F2F2F2")))
writeFileSync(join(out, "logo-light.png"), toPng(svg("#111111")))

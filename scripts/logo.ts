// Renders the wordmark to docs/img/logo-light.png and docs/img/logo-dark.png.
// The word sits on a small plot: a quiet, noisy series that breaks out into the accent end dot,
// with the area fill and axis ticks plotty's own charts use.
import { writeFileSync } from "node:fs"
import { join } from "node:path"
import { curvePath, type Pt } from "../src/charts/common"
import { toPng } from "../src/index"
import { measure } from "../src/text"

const W = 760
const H = 280
const SIZE = 132
const TRACK = -0.045 * SIZE
const WORD = "plotty"

const textW = measure(WORD, SIZE, 600) + TRACK * (WORD.length - 1)
const dotGap = 84
const x0 = (W - textW - dotGap) / 2
const base = 150
const axisY = 236
const lineStart = x0 - 6
const dot = { x: x0 + textW + dotGap - 12, y: base - SIZE * 0.55 }

// Deterministic noise, so the logo only changes when this file does.
let seed = 11
const rand = () => {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}

/** Flat with small noise under the word, then a late climb into the dot. */
function series(): Pt[] {
  const flatY = base + 44
  const steps = 26
  const pts: Pt[] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const climb = t < 0.78 ? 0 : ((t - 0.78) / 0.22) ** 1.8
    const noise = i > 0 && i < steps ? (rand() - 0.5) * 6 * (1 - climb) : 0
    pts.push([lineStart + (dot.x - lineStart) * t, flatY - climb * (flatY - dot.y) + noise])
  }
  pts[steps] = [dot.x, dot.y]
  return pts
}

function svg(ink: string, accent: string, axis: string): string {
  seed = 11
  const pts = series()
  const line = curvePath(pts, "smooth")
  const area = `${line}L${dot.x},${axisY}L${lineStart},${axisY}Z`
  const ticks: string[] = []
  for (let x = x0 + 8; x <= dot.x + 2; x += 36) {
    ticks.push(`<line x1="${x}" y1="${axisY}" x2="${x}" y2="${axisY + 5}" stroke="${axis}" stroke-width="1.5"/>`)
  }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">` +
    `<defs>` +
    `<linearGradient id="fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${accent}" stop-opacity="0.3"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></linearGradient>` +
    // The plot fades in from the left, as if the series streams in from before the word.
    `<linearGradient id="fade" gradientUnits="userSpaceOnUse" x1="${lineStart}" y1="0" x2="${lineStart + 140}" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity="1"/></linearGradient>` +
    `<mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="url(#fade)"/></mask>` +
    `</defs>` +
    `<g mask="url(#m)">` +
    `<path d="${area}" fill="url(#fill)"/>` +
    `<path d="${line}" fill="none" stroke="${accent}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<line x1="${lineStart}" y1="${axisY}" x2="${dot.x + 8}" y2="${axisY}" stroke="${axis}" stroke-width="1.5"/>${ticks.join("")}` +
    `</g>` +
    `<text x="${x0}" y="${base}" font-family="Inter" font-weight="600" font-size="${SIZE}" letter-spacing="${TRACK}" fill="${ink}">${WORD}</text>` +
    `<circle cx="${dot.x}" cy="${dot.y}" r="22" fill="${accent}" fill-opacity="0.22"/>` +
    `<circle cx="${dot.x}" cy="${dot.y}" r="11" fill="${accent}"/></svg>`
  )
}

const out = join(import.meta.dir, "..", "docs", "img")
writeFileSync(join(out, "logo-dark.png"), toPng(svg("#F7F8F8", "#A8ABFF", "#3D444D")))
writeFileSync(join(out, "logo-light.png"), toPng(svg("#18181B", "#1679E1", "#D0D7DE")))

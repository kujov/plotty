// Renders the wordmark to docs/img/logo-light.png and docs/img/logo-dark.png.
// The word sits on a trend line that climbs into the accent end dot, the same dot plotty's line charts end on.
import { writeFileSync } from "node:fs"
import { join } from "node:path"
import { toPng } from "../src/index"
import { measure } from "../src/text"

const W = 760
const H = 240
const SIZE = 132
const TRACK = -0.045 * SIZE
const WORD = "plotty"

const textW = measure(WORD, SIZE, 600) + TRACK * (WORD.length - 1)
const dotGap = 84
const x0 = (W - textW - dotGap) / 2
const base = 148
// Below the descenders of "p" and "y", then up past the word into the dot.
const lineY = base + SIZE * 0.3
const dot = { x: x0 + textW + dotGap - 12, y: base - SIZE * 0.55 }

function svg(ink: string, accent: string): string {
  const d =
    `M${x0 + 6},${lineY} C${x0 + textW * 0.6},${lineY} ${x0 + textW * 0.9},${lineY} ${x0 + textW + 6},${lineY - 14}` +
    ` S${dot.x - 22},${dot.y + 44} ${dot.x},${dot.y}`
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">` +
    `<defs><linearGradient id="trend" x1="0" x2="1"><stop offset="0" stop-color="${accent}" stop-opacity="0"/>` +
    `<stop offset="0.55" stop-color="${accent}" stop-opacity="0.55"/><stop offset="1" stop-color="${accent}"/></linearGradient></defs>` +
    `<text x="${x0}" y="${base}" font-family="Inter" font-weight="600" font-size="${SIZE}" letter-spacing="${TRACK}" fill="${ink}">${WORD}</text>` +
    `<path d="${d}" fill="none" stroke="url(#trend)" stroke-width="6" stroke-linecap="round"/>` +
    `<circle cx="${dot.x}" cy="${dot.y}" r="22" fill="${accent}" fill-opacity="0.22"/>` +
    `<circle cx="${dot.x}" cy="${dot.y}" r="11" fill="${accent}"/></svg>`
  )
}

const out = join(import.meta.dir, "..", "docs", "img")
writeFileSync(join(out, "logo-dark.png"), toPng(svg("#F7F8F8", "#A8ABFF")))
writeFileSync(join(out, "logo-light.png"), toPng(svg("#18181B", "#1679E1")))

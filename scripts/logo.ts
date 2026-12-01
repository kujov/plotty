// Renders the pixel-art logo to docs/img/logo.png.
import { writeFileSync } from "node:fs"
import { join } from "node:path"
import { toPng } from "../src/index"

// 9 rows per glyph: rows 0-1 ascender, 2-6 x-height, 7-8 descender.
// "#" ink, "o" accent, anything else empty.
const ICON = [
  "############",
  "########oo##",
  "########..##",
  "#####..#..##",
  "#####..#..##",
  "##..#..#..##",
  "##..#..#..##",
  "##..#..#..##",
  "############",
]

// Vertical stems are 2 pixels wide, horizontals 1, for a chunky bitmap look.
const GLYPHS: Record<string, string[]> = {
  p: ["", "", "#####", "##..##", "##..##", "##..##", "#####", "##", "##"],
  l: ["###", ".##", ".##", ".##", ".##", ".##", ".###"],
  o: ["", "", ".####", "##..##", "##..##", "##..##", ".####"],
  t: [".##", ".##", "#####", ".##", ".##", ".##", "..###"],
  y: ["", "", "##..##", "##..##", "##..##", "##..##", ".#####", "....##", "#####"],
}
const WIDTH: Record<string, number> = { p: 6, l: 4, o: 6, t: 5, y: 6 }

const U = 10
const INK = "#0A0A0A"
const ACCENT = "#2563EB"

const cells: string[] = []
function draw(rows: string[], x0: number) {
  rows.forEach((row, y) => {
    ;[...row].forEach((c, x) => {
      if (c === "#" || c === "o")
        cells.push(`<rect x="${(x0 + x) * U}" y="${y * U}" width="${U}" height="${U}" fill="${c === "o" ? ACCENT : INK}"/>`)
    })
  })
}

draw(ICON, 0)
let x = ICON[0]!.length + 3
for (const ch of "plotty") {
  draw(GLYPHS[ch]!, x)
  x += WIDTH[ch]! + 1
}
const contentW = (x - 1) * U
const contentH = 9 * U
const W = 720
const H = 300
const svg =
  `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" shape-rendering="crispEdges">` +
  `<rect width="${W}" height="${H}" fill="#FFFFFF"/>` +
  `<g transform="translate(${(W - contentW) / 2} ${(H - contentH) / 2})">${cells.join("")}</g></svg>`

writeFileSync(join(import.meta.dir, "..", "docs", "img", "logo.png"), toPng(svg, 2))

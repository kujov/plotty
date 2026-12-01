// The logo is a plotty chart: the word "plotty" plotted as points on a scatter plot.
// Renders docs/img/logo-light.png and docs/img/logo-dark.png.
import { writeFileSync } from "node:fs"
import { join } from "node:path"
import { formatIssues, render, toPng } from "../src/index"

// 9 rows per glyph: rows 0-1 ascender, 2-6 x-height, 7-8 descender. "#" is a point.
const GLYPHS: Record<string, string[]> = {
  p: ["", "", "####", "#...#", "#...#", "#...#", "####", "#", "#"],
  l: ["##", ".#", ".#", ".#", ".#", ".#", ".##"],
  o: ["", "", ".###", "#...#", "#...#", "#...#", ".###"],
  t: [".#", ".#", "####", ".#", ".#", ".#", "..##"],
  y: ["", "", "#...#", "#...#", "#...#", "#...#", ".####", "....#", ".###"],
}
const WIDTH: Record<string, number> = { p: 5, l: 3, o: 5, t: 4, y: 5 }

const points: { x: number; y: number; kind: string }[] = []
// Offsets center the word in the axis range the chart picks (0 to 35, 0 to 10).
let x0 = 2
for (const ch of "plotty") {
  GLYPHS[ch]!.forEach((row, r) => {
    ;[...row].forEach((c, col) => {
      if (c === "#") points.push({ x: x0 + col, y: 9 - r, kind: "ink" })
    })
  })
  x0 += WIDTH[ch]! + 1
}
// The accent: the top-right point of the "y", where a line chart would put its end dot.
const accent = points.filter((p) => p.y === 7).reduce((a, b) => (b.x > a.x ? b : a))
accent.kind = "accent"
// Accent last, so it draws on top and takes the second palette color.
points.sort((a, b) => (a.kind === "accent" ? 1 : 0) - (b.kind === "accent" ? 1 : 0))

const variants = {
  dark: { base: "midnight", palette: ["#E6E7EA", "#7C80F4"] },
  light: { base: "light", palette: ["#18181B", "#2563EB"] },
} as const

for (const [name, theme] of Object.entries(variants)) {
  const result = render({
    type: "scatter",
    data: points,
    x: "x",
    y: "y",
    series: "kind",
    legend: false,
    highlight: "accent",
    theme: { ...theme, yAxis: "none", gridDash: "1 4" },
    width: 880,
    height: 340,
  })
  if (!result.ok) throw new Error(formatIssues(result.issues))
  if (result.issues.length) console.log(`logo-${name}:\n${formatIssues(result.issues)}`)
  writeFileSync(join(import.meta.dir, "..", "docs", "img", `logo-${name}.png`), toPng(result.svg))
}

import { expect, test } from "bun:test"
import { curvePath } from "../src/charts/common"
import { render } from "../src/index"
import { niceTicks } from "../src/scale"
import { quadsOverlap, textCorners } from "../src/scene"
import { measure } from "../src/text"
import { validate } from "../src/validate"

const bar = {
  type: "bar",
  data: [
    { m: "Jan", v: 10 },
    { m: "Feb", v: 20 },
  ],
  x: "m",
  y: "v",
}

test("niceTicks covers the range with round steps", () => {
  expect(niceTicks(0, 71200, 5)).toEqual([0, 20000, 40000, 60000, 80000])
  expect(niceTicks(3.6, 4.7, 4)).toEqual([3.5, 4, 4.5, 5])
  expect(niceTicks(-12, 30, 5)).toEqual([-20, -10, 0, 10, 20, 30])
})

test("measure uses real font metrics", () => {
  expect(measure("WWW", 12)).toBeGreaterThan(measure("iii", 12) * 2)
  expect(measure("Hello", 24)).toBeCloseTo(measure("Hello", 12) * 2, 5)
  expect(measure("Hello", 12, 600)).toBeGreaterThan(measure("Hello", 12, 400))
})

test("validate suggests fixes for typos", () => {
  const issues = validate({ ...bar, type: "bars", x: "mm", theme: "drak", colour: "red" })
  const fixes = Object.fromEntries(issues.map((i) => [i.path, i.fix]))
  expect(fixes.type).toBe('Did you mean "bar"?')
  expect(fixes.x).toBe('Did you mean "m"?')
  expect(fixes.theme).toBe('Did you mean "dark"?')
  expect(issues.find((i) => i.path === "colour")?.severity).toBe("warning")
})

test("validate rejects non-numeric values and mixed series modes", () => {
  expect(validate({ ...bar, data: [{ m: "Jan", v: "ten" }] })[0]?.message).toContain("non-numeric")
  const both = validate({ ...bar, y: ["v", "w"], series: "m", data: [{ m: "a", v: 1, w: 2 }] })
  expect(both.some((i) => i.path === "series" && i.severity === "error")).toBe(true)
})

test("render returns svg for a valid spec and no svg for an invalid one", () => {
  const ok = render(bar)
  expect(ok.ok).toBe(true)
  if (ok.ok) expect(ok.svg.startsWith("<svg")).toBe(true)
  expect(render({ ...bar, type: "nope" }).ok).toBe(false)
})

test("every chart type renders without errors", () => {
  for (const type of ["bar", "line", "area", "scatter", "donut", "pie"]) {
    const r = render({
      type,
      data: [
        { a: 1, b: 2 },
        { a: 2, b: 5 },
        { a: 3, b: 3 },
      ],
      x: "a",
      y: "b",
    })
    expect(r.issues.filter((i) => i.severity === "error")).toEqual([])
  }
})

test("overlap detection handles rotated text", () => {
  const t = (x: number, rotate = 0) => textCorners({ kind: "text", x, y: 0, text: "Long label", size: 12, fill: "#000", rotate }, "sans")
  expect(quadsOverlap(t(0), t(20))).toBe(true)
  expect(quadsOverlap(t(0), t(200))).toBe(false)
  expect(quadsOverlap(t(0, -40), t(30, -40))).toBe(false)
})

test("lint flags overlapping labels on a cramped canvas", () => {
  const data = Array.from({ length: 30 }, (_, i) => ({ c: `Category number ${i}`, v: i }))
  const r = render({ type: "bar", horizontal: true, data, x: "c", y: "v", height: 200 })
  expect(r.issues.some((i) => i.message.includes("overlap"))).toBe(true)
})

test("theme tokens cannot inject markup into the SVG", () => {
  const evil = 'red"/><script>alert(1)</script><rect fill="'
  const bad = render({ ...bar, theme: { background: evil, palette: [evil], fontSize: '12"><x' } })
  expect(bad.ok).toBe(false)
  expect(bad.issues.map((i) => i.path)).toEqual(expect.arrayContaining(["theme.background", "theme.palette", "theme.fontSize"]))

  const titled = render({ ...bar, title: "<script>alert(1)</script>", theme: { palette: ["rgb(10, 20, 30)", "teal"] } })
  expect(titled.ok).toBe(true)
  if (titled.ok) expect(titled.svg).not.toContain("<script>")
})

test("rules, kpi, highlight and curve render, and typos get hints", () => {
  const spec = {
    ...bar,
    kpi: { value: 15, unit: "ms", delta: "-20%", lowerIsBetter: true },
    rules: [{ y: "mean" }, { y: 25, label: "SLO" }],
    highlight: "Feb",
  }
  const r = render(spec)
  expect(r.ok).toBe(true)
  if (r.ok) {
    const texts = r.scene.nodes.filter((n) => n.kind === "text").map((n) => (n as { text: string }).text)
    expect(texts).toEqual(expect.arrayContaining(["Avg 15", "SLO 25", "↘ -20%"]))
  }
  expect(validate({ ...bar, highlight: "Fbe" }).find((i) => i.path === "highlight")?.fix).toBe('Did you mean "Feb"?')
  expect(validate({ ...bar, rules: [{ y: "avg" }] })[0]?.path).toBe("rules[0].y")
  expect(validate({ ...bar, curve: "bezier" })[0]?.path).toBe("curve")
})

test("smooth curves stay within the data range", () => {
  const ys = [10, 10, 80, 80, 20]
  const d = curvePath(
    ys.map((y, i) => [i * 10, y] as [number, number]),
    "smooth",
  )
  const nums = [...d.matchAll(/,(-?[\d.]+)/g)].map((m) => Number(m[1]))
  expect(Math.min(...nums)).toBeGreaterThanOrEqual(10)
  expect(Math.max(...nums)).toBeLessThanOrEqual(80)
})

test("every theme renders without lint issues on a basic chart", () => {
  for (const theme of ["light", "dark", "midnight", "terminal", "paper"]) {
    const r = render({
      ...bar,
      y: ["v", "w"],
      data: [
        { m: "Jan", v: 10, w: 4 },
        { m: "Feb", v: 20, w: 9 },
      ],
      theme,
    })
    expect(r.issues).toEqual([])
  }
})

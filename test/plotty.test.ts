import { describe, expect, test } from "bun:test"
import { curvePath } from "../src/charts/common"
import { percentile } from "../src/charts/histogram"
import { render } from "../src/index"
import { parseProfile } from "../src/profile"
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
  for (const theme of ["light", "dark", "midnight", "terminal", "paper", "spectrum"]) {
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

describe("profiles", () => {
  test("folded stacks merge into a tree with totals", () => {
    const p = parseProfile("main;a;b 3\nmain;a 2\nmain;c 5\n# comment\n")
    expect(p.root.total).toBe(10)
    const main = p.root.children[0]!
    expect(main.children.map((c) => [c.name, c.total])).toEqual([
      ["a", 5],
      ["c", 5],
    ])
  })

  test("speedscope sampled and evented profiles parse", () => {
    const shared = { frames: [{ name: "main" }, { name: "work" }] }
    const sampled = parseProfile({ shared, profiles: [{ type: "sampled", unit: "milliseconds", samples: [[0, 1], [0]], weights: [4, 1] }] })
    expect(sampled.root.total).toBe(5)
    expect(sampled.unit).toBe("milliseconds")
    const events = [
      { type: "O", at: 0, frame: 0 },
      { type: "O", at: 2, frame: 1 },
      { type: "C", at: 7, frame: 1 },
      { type: "C", at: 8, frame: 0 },
    ]
    const evented = parseProfile({ shared, profiles: [{ type: "evented", startValue: 0, events }] })
    expect(evented.root.children[0]!.self).toBe(3)
    expect(evented.root.children[0]!.children[0]!.total).toBe(5)
  })

  test("a real Bun .cpuprofile parses to its wall time", async () => {
    const p = parseProfile(await Bun.file(`${import.meta.dir}/../examples/profiles/bun-work.cpuprofile`).text())
    expect(p.format).toBe("cpuprofile")
    expect(p.unit).toBe("ms")
    expect(p.root.total).toBeGreaterThan(350)
    expect(p.root.total).toBeLessThan(450)
  })

  test("bad profiles and focus typos come back with hints", () => {
    expect(validate({ type: "flamegraph", profile: "main;a" })[0]?.fix).toContain("a;b;c 123")
    const issues = validate({ type: "flamegraph", profile: "main;parse 3", focus: "pars" })
    expect(issues.find((i) => i.path === "focus")?.fix).toBe('Did you mean "parse"?')
    expect(validate({ type: "flamegraph", profilePath: "x.cpuprofile" })[0]?.message).toContain("CLI and MCP")
  })

  test("diff flamegraph colors only frames whose self time changed", () => {
    const r = render({ type: "flamegraph", profile: "main;a 5\nmain;b 1", baseline: "main;a 5\nmain;b 9" })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    const fills = r.scene.nodes.filter((n) => n.kind === "rect" && n.role === "mark").map((n) => (n as { fill: string }).fill)
    expect(new Set(fills).size).toBe(2)
  })
})

describe("perf charts", () => {
  const benchSpec = {
    type: "bench",
    data: [
      { n: "parse", a: 10, b: 7, ea: 0.2, eb: 0.2 },
      { n: "noise", a: 10, b: 9.9, ea: 0.5, eb: 0.5 },
    ],
    x: "n",
    y: ["a", "b"],
    error: ["ea", "eb"],
  }

  test("bench shows deltas and flags differences inside the error bars", () => {
    const r = render(benchSpec)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    const texts = r.scene.nodes.filter((n) => n.kind === "text").map((n) => (n as { text: string }).text)
    expect(texts).toEqual(expect.arrayContaining(["−30%", "−1.0% ~"]))
    expect(r.issues.some((i) => i.message.includes("within the error bars"))).toBe(true)
  })

  test("histogram percentiles interpolate", () => {
    expect(percentile([1, 2, 3, 4, 5], 50)).toBe(3)
    expect(percentile([0, 10], 95)).toBe(9.5)
  })

  test("timeline rejects spans that end before they start", () => {
    const issues = validate({ type: "timeline", data: [{ s: "a", t0: 5, t1: 2 }], x: "s", y: ["t0", "t1"] })
    expect(issues[0]?.message).toContain("end before they start")
  })
})

describe("profile files", () => {
  test("readInside refuses dotfiles, other extensions and escapes", async () => {
    const { mkdtempSync, writeFileSync, mkdirSync, symlinkSync } = await import("node:fs")
    const { tmpdir } = await import("node:os")
    const { join } = await import("node:path")
    const { readInside } = await import("../src/files")
    const root = mkdtempSync(join(tmpdir(), "plotty-"))
    writeFileSync(join(root, ".env"), "API_KEY=secret")
    writeFileSync(join(root, "notes.md"), "secret 1")
    mkdirSync(join(root, ".git"))
    writeFileSync(join(root, ".git", "x.txt"), "a 1")
    writeFileSync(join(root, "ok.folded"), "main;a 3")
    symlinkSync(join(root, ".env"), join(root, "sneaky.txt"))
    for (const bad of [".env", "notes.md", ".git/x.txt", "../etc/passwd.txt", "sneaky.txt"]) {
      expect("error" in readInside(root, bad)).toBe(true)
    }
    expect(readInside(root, "ok.folded")).toEqual({ text: "main;a 3" })
  })

  test("parse errors never quote the input", () => {
    const issues = validate({ type: "flamegraph", profile: "API_KEY=supersecret" })
    expect(JSON.stringify(issues)).not.toContain("supersecret")
    expect(JSON.stringify(validate({ type: "flamegraph", profile: "{ API_KEY: supersecret }" }))).not.toContain("supersecret")
  })
})

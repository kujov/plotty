// Renders the README showcase to docs/img/<name>-{light,dark}.png.
import { mkdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { formatIssues, render, toPng } from "../src/index"

const days = [
  "Nov 18",
  "Nov 19",
  "Nov 20",
  "Nov 21",
  "Nov 22",
  "Nov 23",
  "Nov 24",
  "Nov 25",
  "Nov 26",
  "Nov 27",
  "Nov 28",
  "Nov 29",
  "Nov 30",
  "Dec 1",
]
const p95 = [412, 405, 431, 398, 420, 415, 402, 288, 214, 196, 201, 188, 192, 185]
const p50 = [138, 135, 142, 131, 139, 137, 133, 96, 74, 70, 72, 68, 69, 66]

const showcase: Record<string, Record<string, unknown>> = {
  hero: {
    type: "line",
    title: "API latency after the query cache shipped",
    subtitle: "GET /search, ms",
    data: days.map((d, i) => ({ day: d, p95: p95[i], p50: p50[i] })),
    x: "day",
    y: ["p95", "p50"],
    width: 880,
    height: 420,
  },
  throughput: {
    type: "bar",
    title: "Throughput, before vs after",
    subtitle: "Requests per second",
    data: [
      { endpoint: "/search", Before: 1840, After: 4120 },
      { endpoint: "/feed", Before: 2650, After: 3900 },
      { endpoint: "/auth", Before: 5200, After: 5480 },
      { endpoint: "/upload", Before: 610, After: 1430 },
    ],
    x: "endpoint",
    y: ["Before", "After"],
    width: 560,
    height: 380,
  },
  hotspots: {
    type: "bar",
    horizontal: true,
    title: "Where the time goes",
    subtitle: "Self time per request, ms",
    data: [
      { fn: "db.query", ms: 41.2 },
      { fn: "JSON.parse", ms: 18.6 },
      { fn: "renderTemplate", ms: 12.1 },
      { fn: "gzip", ms: 7.4 },
      { fn: "auth.verify", ms: 3.9 },
    ],
    x: "fn",
    y: "ms",
    width: 560,
    height: 380,
  },
  memory: {
    type: "area",
    title: "Heap during load test",
    subtitle: "MB, 1k concurrent users",
    data: ["0s", "30s", "60s", "90s", "120s", "150s", "180s", "210s", "240s", "270s", "300s"].map((t, i) => ({
      t,
      heap: [120, 184, 236, 271, 298, 305, 311, 309, 302, 296, 290][i],
    })),
    x: "t",
    y: "heap",
    width: 560,
    height: 380,
  },
  build: {
    type: "bar",
    stacked: true,
    title: "CI build time by phase",
    subtitle: "Seconds, last 6 merges",
    data: ["a41f", "9c2e", "77d0", "e1b5", "3f8a", "c06d"].flatMap((sha, i) => [
      { sha, phase: "Install", s: [38, 37, 12, 11, 12, 11][i] },
      { sha, phase: "Typecheck", s: [52, 54, 55, 31, 30, 29][i] },
      { sha, phase: "Test", s: [96, 98, 97, 95, 62, 58][i] },
      { sha, phase: "Bundle", s: [41, 40, 42, 41, 40, 24][i] },
    ]),
    x: "sha",
    y: "s",
    series: "phase",
    width: 560,
    height: 380,
  },
  cpu: {
    type: "donut",
    title: "CPU time by subsystem",
    data: [
      { part: "Query engine", ms: 4210 },
      { part: "Serialization", ms: 1880 },
      { part: "GC", ms: 1140 },
      { part: "Networking", ms: 690 },
      { part: "Other", ms: 380 },
    ],
    x: "part",
    y: "ms",
    width: 560,
    height: 380,
  },
  bundles: {
    type: "scatter",
    title: "Bundle size vs time to interactive",
    subtitle: "Per route, bubble = requests",
    data: [
      { kb: 120, tti: 1.1, req: 14, app: "Marketing" },
      { kb: 180, tti: 1.4, req: 22, app: "Marketing" },
      { kb: 240, tti: 1.6, req: 19, app: "Marketing" },
      { kb: 410, tti: 2.3, req: 41, app: "Dashboard" },
      { kb: 520, tti: 2.9, req: 56, app: "Dashboard" },
      { kb: 640, tti: 3.6, req: 63, app: "Dashboard" },
      { kb: 760, tti: 4.4, req: 88, app: "Editor" },
      { kb: 930, tti: 4.9, req: 97, app: "Editor" },
      { kb: 300, tti: 2.0, req: 30, app: "Editor" },
    ],
    x: "kb",
    y: "tti",
    size: "req",
    series: "app",
    width: 560,
    height: 380,
  },
  custom: {
    type: "bar",
    title: "Cold start by runtime",
    subtitle: "ms, lower is better",
    data: [
      { rt: "Bun", ms: 8 },
      { rt: "Deno", ms: 21 },
      { rt: "Node", ms: 42 },
      { rt: "Python", ms: 31 },
    ],
    x: "rt",
    y: "ms",
    theme: { base: "dark", palette: ["#FF6B4A"], radius: 10 },
    width: 560,
    height: 380,
  },
}

const out = join(import.meta.dir, "..", "docs", "img")
mkdirSync(out, { recursive: true })

for (const [name, spec] of Object.entries(showcase)) {
  // A spec with its own theme renders once; the rest render in both themes for GitHub's light and dark mode.
  const variants: [string, Record<string, unknown>][] = spec.theme
    ? [[name, spec]]
    : [
        [`${name}-light`, { ...spec, theme: "light" }],
        [`${name}-dark`, { ...spec, theme: "dark" }],
      ]
  for (const [file, s] of variants) {
    const result = render(s)
    if (result.issues.length) console.log(`${file}:\n${formatIssues(result.issues)}`)
    if (result.ok) writeFileSync(join(out, `${file}.png`), toPng(result.svg))
  }
}

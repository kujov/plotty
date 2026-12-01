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

// Deterministic noise so the images only change when the code does.
let seed = 7
const rand = () => {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}
const growth = Array.from({ length: 140 }, (_, i) => {
  const trend = 40 + i * 0.5 + (i > 95 ? (i - 95) ** 1.55 : 0)
  const spike = rand() > 0.94 ? 25 + rand() * 30 : 0
  return { week: `W${i + 1}`, workspaces: Math.round(trend + (rand() - 0.5) * 14 + spike) }
})

const showcase: Record<string, Record<string, unknown>> = {
  hero: {
    type: "area",
    curve: "smooth",
    title: "Checkout API",
    subtitle: "p95 latency after the query cache shipped",
    kpi: { value: 185, unit: "ms", delta: "-55%", lowerIsBetter: true, caption: "Nov 18 to Dec 1, 2026" },
    rules: [{ y: 250, label: "SLO" }],
    data: days.map((d, i) => ({ day: d, p95: p95[i] })),
    x: "day",
    y: "p95",
    width: 880,
    height: 460,
  },
  throughput: {
    type: "bar",
    title: "Throughput",
    subtitle: "Requests per second, after vs before",
    data: [
      { endpoint: "/search", After: 4120, Before: 1840 },
      { endpoint: "/feed", After: 3900, Before: 2650 },
      { endpoint: "/auth", After: 5480, Before: 5200 },
      { endpoint: "/upload", After: 1430, Before: 610 },
    ],
    x: "endpoint",
    y: ["After", "Before"],
    width: 560,
    height: 400,
  },
  hotspots: {
    type: "bar",
    horizontal: true,
    title: "Where the time goes",
    subtitle: "Self time per request, ms",
    highlight: "db.query",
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
    height: 400,
  },
  memory: {
    type: "area",
    curve: "smooth",
    title: "Heap during load test",
    subtitle: "MB, 1k concurrent users",
    rules: [{ y: 350, label: "Budget" }],
    data: ["0s", "30s", "60s", "90s", "120s", "150s", "180s", "210s", "240s", "270s", "300s"].map((t, i) => ({
      t,
      heap: [120, 184, 236, 271, 298, 305, 311, 309, 302, 296, 290][i],
    })),
    x: "t",
    y: "heap",
    width: 560,
    height: 400,
  },
  daily: {
    type: "bar",
    title: "Slow queries",
    kpi: { label: "Daily average", value: 47, unit: "queries", caption: "Sep 15 to 21, 2026" },
    rules: [{ y: "mean" }],
    highlight: "Sat",
    data: ["Tue", "Wed", "Thu", "Fri", "Sat", "Sun", "Mon"].map((d, i) => ({ d, n: [42, 58, 22, 38, 86, 66, 18][i] })),
    x: "d",
    y: "n",
    width: 560,
    height: 400,
  },
  cpu: {
    type: "donut",
    title: "CPU time by subsystem",
    subtitle: "Sampled over 60s",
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
    height: 400,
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
    height: 400,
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
    height: 400,
  },
  midnight: {
    type: "area",
    theme: "midnight",
    eyebrow: "Numbers",
    title: "New workspace creation",
    data: growth,
    x: "week",
    y: "workspaces",
    width: 880,
    height: 480,
  },
  terminal: {
    type: "bar",
    theme: "terminal",
    title: "Cold start by runtime",
    subtitle: "ms, p50 vs p99, lower is better",
    data: [
      { rt: "bun", p50: 8, p99: 14 },
      { rt: "deno", p50: 21, p99: 33 },
      { rt: "node", p50: 42, p99: 61 },
      { rt: "python", p50: 31, p99: 52 },
    ],
    x: "rt",
    y: ["p50", "p99"],
    width: 560,
    height: 400,
  },
}

// A request handler profile, before and after adding a query cache.
const stacks = (cache: boolean) =>
  [
    ["main;http.serve;router.dispatch;checkout.handle;cart.load;db.query;pg.execute", cache ? 520 : 2400],
    ["main;http.serve;router.dispatch;checkout.handle;cart.load;db.query;pg.parseRows", cache ? 140 : 610],
    ["main;http.serve;router.dispatch;checkout.handle;cart.load;cache.get;redis.call", cache ? 310 : 0],
    ["main;http.serve;router.dispatch;checkout.handle;pricing.compute;tax.rules", 640],
    ["main;http.serve;router.dispatch;checkout.handle;pricing.compute;currency.convert", 220],
    ["main;http.serve;router.dispatch;checkout.handle;render.json;JSON.stringify", 760],
    ["main;http.serve;router.dispatch;checkout.handle;render.json;gzip.deflate", 380],
    ["main;http.serve;router.dispatch;auth.verify;jwt.decode", 260],
    ["main;http.serve;router.dispatch;auth.verify;crypto.verify", 410],
    ["main;http.serve;router.dispatch;checkout.handle", 120],
    ["main;http.serve;tls.read", 330],
    ["main;http.serve;body.parse;JSON.parse", 290],
    ["main;gc.minor", cache ? 240 : 380],
    ["main;gc.major", cache ? 90 : 210],
  ]
    .filter(([, n]) => (n as number) > 0)
    .map(([stack, n]) => `${stack} ${n}`)
    .join("\n")

// Log-normal latency samples via Box-Muller.
const lognormal = (median: number, spread: number, n: number) =>
  Array.from({ length: n }, () => {
    const z = Math.sqrt(-2 * Math.log(rand() || 1e-9)) * Math.cos(2 * Math.PI * rand())
    return Math.round(median * Math.exp(spread * z) * 10) / 10
  })

const perf: Record<string, Record<string, unknown>> = {
  flame: {
    type: "flamegraph",
    title: "Checkout CPU profile",
    subtitle: "Folded stacks, 60s sample after the cache shipped",
    profile: stacks(true),
    width: 880,
  },
  flamediff: {
    type: "flamegraph",
    title: "What the cache changed",
    subtitle: "Red frames got slower, blue got faster, by CPU time",
    profile: stacks(true),
    baseline: stacks(false),
    width: 880,
  },
  bench: {
    type: "bench",
    title: "Benchmarks vs main",
    subtitle: "ms per op, mean ± stddev over 30 runs",
    data: [
      { name: "parse 1MB JSON", main: 12.4, pr: 8.1, mainSd: 0.4, prSd: 0.3 },
      { name: "render template", main: 3.9, pr: 3.8, mainSd: 0.3, prSd: 0.3 },
      { name: "checkout e2e", main: 182, pr: 121, mainSd: 9, prSd: 7 },
      { name: "cold start", main: 41, pr: 44, mainSd: 1.2, prSd: 1.1 },
      { name: "gzip 10MB", main: 96, pr: 71, mainSd: 3, prSd: 2.5 },
    ],
    x: "name",
    y: ["main", "pr"],
    error: ["mainSd", "prSd"],
    width: 880,
  },
  latency: {
    type: "histogram",
    title: "Request latency",
    subtitle: "GET /checkout, ms, 5,000 requests each",
    data: [
      ...lognormal(120, 0.45, 5000).map((ms) => ({ ms, build: "after" })),
      ...lognormal(260, 0.5, 5000).map((ms) => ({ ms, build: "before" })),
    ].filter((r) => r.ms < 900),
    x: "ms",
    series: "build",
    width: 880,
    height: 440,
  },
  trace: {
    type: "timeline",
    title: "Trace: POST /checkout",
    subtitle: "ms since request start",
    data: [
      { span: "POST /checkout", start: 0, end: 214, service: "gateway" },
      { span: "auth.verify", start: 4, end: 22, service: "auth" },
      { span: "cart.load", start: 24, end: 61, service: "api" },
      { span: "cache.get cart:91f", start: 25, end: 29, service: "redis" },
      { span: "db.query items", start: 30, end: 58, service: "postgres" },
      { span: "pricing.compute", start: 62, end: 118, service: "api" },
      { span: "tax.rules", start: 70, end: 109, service: "api" },
      { span: "payment.authorize", start: 120, end: 196, service: "payments" },
      { span: "render.json", start: 198, end: 211, service: "api" },
    ],
    x: "span",
    y: ["start", "end"],
    series: "service",
    width: 880,
  },
}
Object.assign(showcase, perf)

// The spectrum theme, rendered once since it is dark by design.
const hours = ["00", "02", "04", "06", "08", "10", "12", "14", "16", "18", "20", "22"]
const wave = (base: number, amp: number, phase: number) => hours.map((_, i) => Math.round(base + amp * Math.sin((i + phase) / 1.9)))
const services = {
  api: wave(120, 40, 0),
  search: wave(180, 55, 2),
  auth: wave(60, 18, 4),
  payments: wave(240, 70, 1),
  feed: wave(95, 30, 3),
}
const spectrum: Record<string, Record<string, unknown>> = {
  "spectrum-bars": {
    type: "bar",
    theme: "spectrum",
    colorBy: "category",
    title: "p95 by endpoint",
    subtitle: "ms, last 24 hours",
    data: [
      { e: "/search", ms: 182 },
      { e: "/feed", ms: 141 },
      { e: "/cart", ms: 118 },
      { e: "/auth", ms: 64 },
      { e: "/upload", ms: 233 },
      { e: "/pay", ms: 196 },
      { e: "/user", ms: 71 },
      { e: "/img", ms: 152 },
      { e: "/ws", ms: 98 },
    ],
    x: "e",
    y: "ms",
    labels: false,
    width: 560,
    height: 400,
  },
  "spectrum-lines": {
    type: "line",
    theme: "spectrum",
    curve: "smooth",
    title: "Latency by service",
    subtitle: "p95 ms, today",
    data: hours.map((h, i) => Object.fromEntries([["h", h], ...Object.entries(services).map(([k, v]) => [k, v[i]])])),
    x: "h",
    y: Object.keys(services),
    width: 560,
    height: 400,
  },
  "spectrum-donut": {
    type: "donut",
    theme: "spectrum",
    title: "Where requests go",
    subtitle: "Share of 2.4M requests",
    data: [
      { s: "search", n: 820000 },
      { s: "feed", n: 540000 },
      { s: "auth", n: 410000 },
      { s: "payments", n: 260000 },
      { s: "uploads", n: 190000 },
      { s: "other", n: 180000 },
    ],
    x: "s",
    y: "n",
    format: "compact",
    width: 560,
    height: 400,
  },
  "spectrum-flame": { ...perf.flame, theme: "spectrum", width: 560, subtitle: "Folded stacks, 60s" },
}
Object.assign(showcase, spectrum)

// The self-check loop: a first try that lint flags, and the fix it suggests.
const cpuByService = [
  ["search", 412],
  ["checkout", 288],
  ["feed", 196],
  ["auth", 141],
  ["images", 120],
  ["payments", 96],
  ["email", 61],
  ["webhooks", 44],
  ["search-index", 38],
  ["exports", 22],
  ["admin", 15],
].map(([s, ms]) => ({ s, ms }))
const loop: Record<string, Record<string, unknown>> = {
  "loop-before": {
    type: "donut",
    title: "CPU time by service",
    subtitle: "ms per request",
    data: cpuByService,
    x: "s",
    y: "ms",
    width: 560,
    height: 400,
  },
  "loop-after": {
    type: "bar",
    horizontal: true,
    highlight: "search",
    title: "CPU time by service",
    subtitle: "ms per request",
    data: cpuByService,
    x: "s",
    y: "ms",
    width: 560,
    height: 400,
  },
}
Object.assign(showcase, loop)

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

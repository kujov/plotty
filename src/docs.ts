import { CHART_TYPES, NUMBER_FORMATS } from "./spec"
import { THEME_KEYS, THEME_NAMES } from "./theme"

const list = (xs: readonly string[]) => xs.map((x) => `"${x}"`).join(" | ")

/** Spec reference for agents. Served by `plotty schema` and the `chart_schema` MCP tool. */
export const SPEC_DOC = `# plotty spec

A JSON object. Only type, data, x and y are required. Defaults already look designed: add options only when needed.

## Fields
- type: ${list(CHART_TYPES)}
- data: array of row objects, e.g. [{"month":"Jan","sales":120}]
- x: column for categories. For scatter: a numeric column.
- y: value column, or a list of columns for wide data (one series per column).
- series: long data only. Column whose values split y into series. Needs a single y column.
- size: scatter only. Numeric column mapped to bubble size.
- eyebrow, title, subtitle: strings. Eyebrow is a small muted line above the title.
- kpi: headline number above the chart. {"value": 185, "unit": "ms", "label"?, "delta"?: "-55%", "lowerIsBetter"?: true, "caption"?}
- rules: reference lines, e.g. [{"y": 250, "label": "SLO"}, {"y": "mean"}].
- highlight: one category to draw in the accent color; other bars turn neutral. Use it to point at the hot path.
- colorBy: "category" gives each bar its own color (single-series bar charts).
- curve: "linear" (default), "smooth" (monotone, never overshoots) or "step". Line and area only.
- theme: ${list(THEME_NAMES)}, or an object of tokens with optional "base".
  Tokens: ${THEME_KEYS.join(", ")}.
- width, height: pixels, 200 to 4000. Defaults 720 x 440 (400 for donut and pie).
- stacked: bar and area. horizontal: bar.
- labels: value labels on bars. Default on for one series with 12 bars or fewer.
- format, xFormat: ${list(NUMBER_FORMATS)}. "percent" expects fractions (0.42 = 42%).

## Performance charts
- flamegraph: "profile" is folded stacks text ("main;parse;tokenize 42" per line), speedscope JSON or a V8 .cpuprofile.
  Over MCP or the CLI, pass "profilePath" instead of inlining a large profile.
  "focus": frame name to zoom into (drill down by rendering again with a deeper focus).
  "baseline" (or "baselinePath"): second profile; the chart becomes a diff flamegraph, red slower, blue faster.
  "normalize": true compares shares of each total instead of absolute time, for profiles of different length.
  "icicle": true puts the root at the top.
- bench: "x" benchmark name, "y" [baseline, candidate], optional "error" [baselineErr, candidateErr] columns.
  "lowerIsBetter" defaults to true. Differences inside the error bars are marked ~ and reported.
- histogram: "x" is a column of raw samples, e.g. latency in ms. Optional "series" to overlay before/after.
  "percentiles" default [50, 95, 99]. "bins" overrides the automatic bin count.
- timeline: one row per span. "x" span name, "y" [start, end], optional "series" for the service or kind.

## Choosing a type
- Compare categories: bar. Long category names or many categories: bar with horizontal: true.
- Change over time: line. Volume over time: area. Parts of a whole over time: stacked bar or stacked area.
- Parts of a whole, 2 to 6 parts: donut. Relationship between 2 numbers: scatter.
- Before vs after: grouped bar with y ["After", "Before"]. The first series gets the accent.
- Performance: add a kpi for the headline number and a rule for the SLO or budget.
- Where CPU time goes: flamegraph. What a change did to CPU: flamegraph with baseline.
- Benchmark results before vs after: bench. Latency spread and tails: histogram. One request end to end: timeline.

## Examples
Wide data, two series:
{"type":"line","title":"Daily active users","data":[{"d":"Mon","Web":1820,"Mobile":2410},{"d":"Tue","Web":1950,"Mobile":2530}],"x":"d","y":["Web","Mobile"]}

Long data, stacked:
{"type":"bar","stacked":true,"data":[{"m":"Jul","team":"Ads","cost":8},{"m":"Jul","team":"Infra","cost":5}],"x":"m","y":"cost","series":"team"}

Custom theme:
{"type":"donut","data":[{"src":"Search","v":48},{"src":"Direct","v":22}],"x":"src","y":"v","theme":{"base":"dark","palette":["#F59F00","#4C6EF5"]}}

## Self-check
Every render returns issues. Each warning has a fix hint: apply it, render again, and look at the image.
`

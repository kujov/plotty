<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/logo-dark.png">
  <img src="docs/img/logo-light.png" alt="plotty" width="520">
</picture>

### Beautiful charts for AI agents. JSON in, a designed chart out, plus what's wrong with it.

[Install](#install) • [Charts](#what-it-draws) • [Perf](#performance-charts) • [Self-check](#the-agent-checks-its-own-work) • [Themes](#make-it-yours)

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/hero-dark.png">
  <img src="docs/img/hero-light.png" alt="Area chart card: Checkout API p95 latency 185 ms, down 55 percent, under a 250 ms SLO line" width="880">
</picture>

</div>

## Install

```sh
bun add -g github:kujov/plotty && claude mcp add plotty -s user -- "$(bun pm bin -g)/plotty" mcp
```

That's it. Ask your agent for a chart and it renders, looks at the PNG, and fixes its own mistakes.

<details>
<summary>Other agents and setups</summary>

Any MCP client works. The server runs over stdio. Use the absolute path from `bun pm bin -g`:

```json
{ "mcpServers": { "plotty": { "command": "/Users/you/.bun/bin/plotty", "args": ["mcp"] } } }
```

To use the `plotty` CLI directly, add `$(bun pm bin -g)` to your `PATH`.

Private fork? `github:` installs need a public repo. Install over SSH instead:
`bun add -g git+ssh://git@github.com/<you>/plotty.git`

Charts saved with `out` stay inside `PLOTTY_OUT_DIR`. Profiles read with `profilePath` stay inside `PLOTTY_IN_DIR`, must
end in `.cpuprofile`, `.json`, `.folded`, `.collapsed` or `.txt`, and can't sit in a dot folder. Both default to the
folder the server starts in; point `PLOTTY_IN_DIR` at a profiles folder to narrow what an agent can read.

</details>

## What it draws

<table>
<tr>
<td width="50%">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/throughput-dark.png">
  <img src="docs/img/throughput-light.png" alt="Grouped bars: throughput after vs before">
</picture>
</td>
<td width="50%">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/hotspots-dark.png">
  <img src="docs/img/hotspots-light.png" alt="Horizontal bars with db.query highlighted">
</picture>
</td>
</tr>
<tr>
<td width="50%">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/daily-dark.png">
  <img src="docs/img/daily-light.png" alt="Bars with a KPI, a mean line and Saturday highlighted">
</picture>
</td>
<td width="50%">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/memory-dark.png">
  <img src="docs/img/memory-light.png" alt="Smooth area with a budget line">
</picture>
</td>
</tr>
<tr>
<td width="50%">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/cpu-dark.png">
  <img src="docs/img/cpu-light.png" alt="Donut with a table legend">
</picture>
</td>
<td width="50%">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/build-dark.png">
  <img src="docs/img/build-light.png" alt="Stacked bars: CI build time by phase">
</picture>
</td>
</tr>
</table>

`bar` (grouped, stacked, horizontal) · `line` · `area` (stacked) · `scatter` (bubbles) · `donut` · `pie`

## One spec, no styling

This is the whole input for the hero chart:

```json
{
  "type": "area",
  "curve": "smooth",
  "title": "Checkout API",
  "subtitle": "p95 latency after the query cache shipped",
  "kpi": { "value": 185, "unit": "ms", "delta": "-55%", "lowerIsBetter": true },
  "rules": [{ "y": 250, "label": "SLO" }],
  "data": [{ "day": "Nov 18", "p95": 412 }, { "day": "Nov 19", "p95": 405 }],
  "x": "day",
  "y": "p95"
}
```

Spacing, ticks, number formats, legends and colors are decided for you. Long labels tilt or thin out. Bars start at zero.

Built for performance work:

- `kpi`: the headline number, with a delta colored by whether lower is better
- `rules`: reference lines like an SLO, a budget, or `"mean"`
- `highlight`: put the hot path in the accent color and the rest in neutral
- `curve`: `linear`, `smooth` (monotone, never overshoots) or `step`

## The agent checks its own work

Mistakes come back as fix hints, not stack traces:

```
error type: "type" must be one of "bar", "line", "area", "scatter", "donut", "pie". Fix: Did you mean "bar"?
error x: Column "mnth" is not in data. Fix: Did you mean "month"?
error theme: Unknown theme "drak". Fix: Did you mean "dark"?
warn colour: Unknown key "colour" is ignored. Fix: Set colors with "theme": {"palette": ["#4C6EF5", ...]}.
```

Lint runs on the real layout, measured with the same font the PNG is drawn with:

```
warn render: 12 pair(s) of x-axis labels overlap each other. Fix: Shorten category names, raise "width", or use "horizontal": true.
warn render: 11 slices are hard to compare. Fix: Group small slices into "Other", or use type "bar" with "horizontal": true.
```

`render_chart` returns the PNG and the issues together, so the agent looks, fixes and renders again.

## Make it yours

Six built-in themes. `light` and `dark` are shown above.

<table>
<tr>
<td width="62%"><img src="docs/img/midnight.png" alt="midnight theme: pure black, large title, dotted grid, indigo area"></td>
<td width="38%"><img src="docs/img/terminal.png" alt="terminal theme: mono type, hairline frame, orange and hatched bars"></td>
</tr>
<tr>
<td><code>midnight</code>: pure black, big title, dotted grid</td>
<td><code>terminal</code>: mono, hairlines, hatching</td>
</tr>
</table>

### spectrum

Built from [oklch.fyi](https://oklch.fyi/color-palettes): nine hues at one lightness and chroma, `oklch(0.8 0.193 h)`, so no
color shouts louder than another. The `light` and `dark` themes use the same site's 12-step scales.

<table>
<tr>
<td width="50%"><img src="docs/img/spectrum-bars.png" alt="spectrum theme: bars colored by category"></td>
<td width="50%"><img src="docs/img/spectrum-lines.png" alt="spectrum theme: smooth lines, one per service"></td>
</tr>
<tr>
<td><img src="docs/img/spectrum-donut.png" alt="spectrum theme: donut with a table legend"></td>
<td><img src="docs/img/spectrum-flame.png" alt="spectrum theme: flamegraph"></td>
</tr>
</table>

```json
{ "type": "bar", "theme": "spectrum", "colorBy": "category", "data": [...], "x": "endpoint", "y": "p95" }
```

Or override any token:

```json
"theme": { "base": "dark", "palette": ["#FF6B4A", "#8B8B92"], "radius": 8, "yAxis": "left" }
```

Tokens: `background` `border` `cardRadius` `foreground` `muted` `grid` `gridDash` `axis` `neutral` `palette` `titleMark`
`positive` `negative` `font` (`sans` Inter or `mono` Geist Mono) `fontSize` `titleSize` `titleWeight` `kpiSize` `radius`
`padding` `lineWidth` `hatch` `yAxis`.

## CLI and library

```sh
plotty render spec.json -o chart.png    # or .svg
plotty lint spec.json
plotty schema                           # spec reference for agents
```

```ts
import { render, toPng } from "plotty"

const result = render(spec)
if (result.ok) await Bun.write("chart.png", toPng(result.svg))
console.log(result.issues)
```

No browser and no canvas: layout is pure TypeScript, and PNGs come from [resvg](https://github.com/linebender/resvg) with
bundled fonts.

## Performance charts

Built for agents doing optimization work. Point it at a profile, a benchmark run or a trace.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/flamediff-dark.png">
  <img src="docs/img/flamediff-light.png" alt="Diff flamegraph: pg.execute got faster, redis and cache.get are new" width="880">
</picture>

```json
{ "type": "flamegraph", "profilePath": "after.cpuprofile", "baselinePath": "before.cpuprofile" }
```

Flamegraphs read folded stacks, [speedscope](https://www.speedscope.app) JSON and V8 `.cpuprofile` files, so
`bun --cpu-prof`, `node --cpu-prof`, Chrome DevTools, `perf script | stackcollapse` and py-spy all work. Add `focus` to
drill into one function.

<table>
<tr>
<td width="50%">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/bench-dark.png">
  <img src="docs/img/bench-light.png" alt="Benchmark comparison with error bars and deltas">
</picture>
</td>
<td width="50%">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/latency-dark.png">
  <img src="docs/img/latency-light.png" alt="Latency histogram, after vs before, with p50, p95 and p99">
</picture>
</td>
</tr>
<tr>
<td>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/flame-dark.png">
  <img src="docs/img/flame-light.png" alt="Flamegraph tinted by self time">
</picture>
</td>
<td>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/trace-dark.png">
  <img src="docs/img/trace-light.png" alt="Trace waterfall for POST /checkout">
</picture>
</td>
</tr>
</table>

`bench` marks a difference that sits inside the error bars with `~` and tells the agent it may be noise.

## Roadmap

- Interactive HTML output: tooltips and click-to-drill
- Combo bar + line, heatmap, sparkline, KPI grid
- Time axis and annotations

## Develop

```sh
bun install
bun test
bun run format
bun scripts/showcase.ts    # regenerates the charts in this README
bun scripts/logo.ts        # regenerates the logo
```

Inter and Geist Mono are bundled under the SIL Open Font License (`fonts/*-OFL.txt`).

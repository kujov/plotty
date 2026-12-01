<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/logo-dark.png">
  <img src="docs/img/logo-light.png" alt="plotty" width="420">
</picture>

### Charts your AI agent can check and fix itself.

JSON in, a designed chart out, plus a list of what's wrong with it.<br>
Built for performance work: flamegraphs, benchmark diffs, latency, traces.

[![Bun](https://img.shields.io/badge/Bun-14151A?style=flat-square&logo=bun&logoColor=FBF0DF)](https://bun.sh)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)](ARCHITECTURE.md)
[![MCP server](https://img.shields.io/badge/MCP_server-F28C28?style=flat-square&logo=modelcontextprotocol&logoColor=white)](#install)
[![Claude Code](https://img.shields.io/badge/Claude_Code-D97757?style=flat-square&logo=claude&logoColor=white)](#install)
[![MIT](https://img.shields.io/badge/MIT-4C7DD9?style=flat-square&logo=opensourceinitiative&logoColor=white)](LICENSE)

[Install](#install) • [Perf charts](#performance-charts) • [Self-check](#the-agent-checks-its-own-work) • [Charts](#everyday-charts) • [Themes](#themes)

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

Then ask your agent for a chart. It writes a small spec, gets back the PNG and a list of issues, and fixes its own mistakes.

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

## Performance charts

Point it at a profile, a benchmark run or a trace. This is what changed when a query cache shipped:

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
  <img src="docs/img/flame-light.png" alt="Flamegraph, each package in its own color">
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

## The agent checks its own work

Every render comes back with lint, run on the real layout. Here an agent's first try was a donut:

<table>
<tr>
<td width="50%">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/loop-before-dark.png">
  <img src="docs/img/loop-before-light.png" alt="First try: a donut with 11 slices">
</picture>
</td>
<td width="50%">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/loop-after-dark.png">
  <img src="docs/img/loop-after-light.png" alt="After the fix: horizontal bars with search highlighted">
</picture>
</td>
</tr>
<tr>
<td>

```
warn 11 slices are hard to compare.
  Fix: Group small slices into "Other", or
  use type "bar" with "horizontal": true.
warn 11 series but only 10 palette colors,
  so colors repeat.
```

</td>
<td>

```json
{ "type": "bar", "horizontal": true,
  "highlight": "search", ... }
```

No issues.

</td>
</tr>
</table>

Spec mistakes come back as fix hints, not stack traces:

```
error x: Column "mnth" is not in data. Fix: Did you mean "month"?
error theme: Unknown theme "drak". Fix: Did you mean "dark"?
error focus: No frame named "handel". Fix: Did you mean "handle"?
```

## Everyday charts

<table>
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
<td>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/throughput-dark.png">
  <img src="docs/img/throughput-light.png" alt="Grouped bars: throughput after vs before">
</picture>
</td>
<td>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/build-dark.png">
  <img src="docs/img/build-light.png" alt="Stacked bars: CI build time by phase">
</picture>
</td>
</tr>
</table>

`bar` (grouped, stacked, horizontal) · `line` · `area` · `scatter` · `donut` · `pie` · `flamegraph` · `bench` ·
`histogram` · `timeline`

The hero chart above is this whole spec:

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

- `kpi`: the headline number, with a delta colored by whether lower is better
- `rules`: reference lines like an SLO, a budget, or `"mean"`
- `highlight`: the hot path in the accent color, the rest neutral
- `curve`: `linear`, `smooth` (monotone, never overshoots) or `step`

## Themes

`light` and `dark` use the 12-step scales from [oklch.fyi](https://oklch.fyi/color-palettes). Four more ship built in.

<table>
<tr>
<td width="50%"><img src="docs/img/spectrum-bars.png" alt="spectrum theme: bars colored by category"></td>
<td width="50%"><img src="docs/img/spectrum-lines.png" alt="spectrum theme: smooth lines, one per service"></td>
</tr>
<tr>
<td><code>spectrum</code>: nine hues at <code>oklch(0.8 0.193 h)</code></td>
<td><code>spectrum</code>, lines</td>
</tr>
<tr>
<td><img src="docs/img/midnight.png" alt="midnight theme: pure black, large title, dotted grid"></td>
<td><img src="docs/img/terminal.png" alt="terminal theme: mono type, hairlines, hatching"></td>
</tr>
<tr>
<td><code>midnight</code>: pure black, big title, dotted grid</td>
<td><code>terminal</code>: mono, hairlines, hatching</td>
</tr>
</table>

Or override any token:

```json
"theme": { "base": "dark", "palette": ["#FF6B4A", "#8B8B92"], "radius": 0, "yAxis": "left" }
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
bundled fonts. See [ARCHITECTURE.md](ARCHITECTURE.md) for how it works.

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

MIT licensed. Inter and Geist Mono are bundled under the SIL Open Font License (`fonts/*-OFL.txt`).

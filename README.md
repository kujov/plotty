<div align="center">

# plotty

**Beautiful charts for AI agents.**<br>
Your agent writes a tiny JSON spec. plotty draws a chart that looks designed, then tells the agent what's wrong with it.

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/hero-dark.png">
  <img src="docs/img/hero-light.png" alt="Line chart: API latency p95 and p50 dropping after a query cache shipped" width="880">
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

Charts saved with `out` stay inside `PLOTTY_OUT_DIR`, which defaults to the folder the server starts in.

</details>

## What it draws

<table>
<tr>
<td width="50%">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/throughput-dark.png">
  <img src="docs/img/throughput-light.png" alt="Grouped bar chart: throughput before vs after per endpoint">
</picture>
</td>
<td width="50%">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/hotspots-dark.png">
  <img src="docs/img/hotspots-light.png" alt="Horizontal bar chart: self time per function">
</picture>
</td>
</tr>
<tr>
<td>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/build-dark.png">
  <img src="docs/img/build-light.png" alt="Stacked bar chart: CI build time by phase">
</picture>
</td>
<td>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/memory-dark.png">
  <img src="docs/img/memory-light.png" alt="Area chart: heap during a load test">
</picture>
</td>
</tr>
<tr>
<td>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/bundles-dark.png">
  <img src="docs/img/bundles-light.png" alt="Bubble scatter: bundle size vs time to interactive">
</picture>
</td>
<td>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/cpu-dark.png">
  <img src="docs/img/cpu-light.png" alt="Donut chart: CPU time by subsystem">
</picture>
</td>
</tr>
</table>

`bar` (grouped, stacked, horizontal) · `line` · `area` (stacked) · `scatter` (bubbles) · `donut` · `pie`

## One spec, no styling

This is the whole input for the "Where the time goes" chart above:

```json
{
  "type": "bar",
  "horizontal": true,
  "title": "Where the time goes",
  "subtitle": "Self time per request, ms",
  "data": [
    { "fn": "db.query", "ms": 41.2 },
    { "fn": "JSON.parse", "ms": 18.6 },
    { "fn": "renderTemplate", "ms": 12.1 }
  ],
  "x": "fn",
  "y": "ms"
}
```

Spacing, ticks, number formats, value labels, legends and colors are decided for you. Long labels tilt, then thin out, then
truncate. Bars start at zero. Lines zoom in when the data sits far from zero.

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

<img src="docs/img/custom.png" alt="Bar chart with a custom coral palette and round corners on dark" width="440" align="right">

Pick `light`, `dark` or `paper`, or override any token:

```json
"theme": {
  "base": "dark",
  "palette": ["#FF6B4A"],
  "radius": 10
}
```

Tokens: `background`, `foreground`, `muted`, `grid`, `axis`, `palette`, `fontSize`, `titleSize`, `radius`, `padding`,
`lineWidth`.

<br clear="right">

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
bundled Inter.

## Next: performance charts

plotty is built for agents doing optimization work. Coming up:

- **Flamegraphs** from folded stacks, speedscope and `.cpuprofile`
- **Diff flamegraphs**: before vs after, red slower, blue faster
- **Benchmark comparisons** with `−32%` deltas and error bars
- **Latency distributions** and trace timelines

See [ARCHITECTURE.md](ARCHITECTURE.md) for how it works.

## Develop

```sh
bun install
bun test
bun run format
bun scripts/showcase.ts    # regenerates the images in this README
```

Inter is bundled under the SIL Open Font License (`fonts/OFL.txt`).

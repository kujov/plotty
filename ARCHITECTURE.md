# plotty architecture

Beautiful, customizable charts for AI agents. One small JSON spec in, a designed chart out,
plus a lint report the agent can act on.

## Goals

1. **Taste by default.** The minimal spec already looks designed.
2. **Built for LLMs.** Small schema, hard to get wrong. Errors carry a `fix` hint, not a stack trace.
3. **Self-check loop.** Render to PNG so the agent can look, lint the geometry, fix, re-render.
4. **Themes as tokens.** One theme object restyles every chart.
5. **Works everywhere.** Pure TypeScript, no browser. Library, CLI and MCP server share one core.

## Pipeline

```
                 ┌──────────────────────────── core (pure, no I/O) ────────────────────────────┐
 spec (JSON) ──▶ │ validate ──▶ normalize ──▶ layout + chart ──▶ scene graph ──▶ lint            │
                 │  issues[]     series[]      bar/line/area/       nodes[]        issues[]      │
                 │  + fix hints                scatter/donut/pie                                 │
                 └──────────────────────────────────────┬──────────────────────────────────────┘
                                                        │
                                ┌───────────────────────┼───────────────────────┐
                                ▼                       ▼                       ▼
                           render/svg              render/png               (later)
                           SVG string          resvg, no browser       React, HTML, canvas
                                │                       │
          ┌─────────────────────┼───────────────────────┼─────────────────────┐
          ▼                     ▼                       ▼                     ▼
      library               CLI                     MCP server            agent skill
   render(spec)      plotty render/lint     render_chart → PNG       (later) prompt
                                                + lint report            with examples
```

### Why a scene graph

Charts render to a flat list of positioned nodes (`rect`, `line`, `path`, `circle`, `text`)
before any output format. That buys three things:

- **Lint on real geometry.** Label overlap, clipping and contrast are checked on the exact
  boxes that will be drawn, not guessed from the spec.
- **One layout, many outputs.** SVG, PNG and later React share the same layout.
- **Testable.** Layout is a pure function of spec + theme.

## Modules

| Path | Role |
|---|---|
| `src/spec.ts` | Spec types. The public contract. |
| `src/validate.ts` | Spec checks with `did you mean` and `fix` hints. |
| `src/data.ts` | Wide or long rows to series. Coerces numeric strings. |
| `src/theme.ts` | Theme tokens and presets (`light`, `dark`, `midnight`, `terminal`, `paper`). |
| `src/scale.ts` | Nice ticks, linear and band scales. |
| `src/text.ts` | Text measurement with bundled Inter and Geist Mono metrics, and truncation. |
| `src/format.ts` | Number formats: `auto`, `number`, `compact`, `percent`, `currency`. |
| `src/layout.ts` | Header (eyebrow, title, subtitle, KPI), legends, series paints and hatching. |
| `src/charts/` | One module per chart family. Spec + theme to scene nodes. |
| `src/scene.ts` | Scene node types and text bounding boxes. |
| `src/lint.ts` | Geometry and design checks on the scene. |
| `src/render/` | Scene to SVG, SVG to PNG. |
| `src/index.ts` | Library entry: `render(spec)`. |
| `src/cli.ts` | `plotty render`, `lint`, `schema`, `mcp`. |
| `src/mcp.ts` | MCP server: `render_chart`, `lint_chart`, `chart_schema`. |

## Spec (v0)

```json
{
  "type": "bar",
  "title": "Revenue by region",
  "subtitle": "FY2026, USD",
  "data": [{ "region": "EU", "q1": 120, "q2": 140 }],
  "x": "region",
  "y": ["q1", "q2"],
  "format": "currency",
  "theme": "dark"
}
```

- Wide data: `y` is a list of columns, one series each.
- Long data: `y` is one column and `series` names the column that splits it.
- `theme` is a preset name or `{ "base": "dark", "palette": [...] }`.

## Chart types

v0: `bar` (grouped, stacked, horizontal), `line`, `area` (stacked), `scatter` (optional size),
`donut`, `pie`.

Performance charts, built:

| Type | Input | Shows |
|---|---|---|
| `flamegraph` | Folded stacks, speedscope JSON, V8 `.cpuprofile` (`src/profile.ts`) | Where time goes. Tinted toward the accent by self time. `focus` drills into a subtree. |
| `flamegraph` + `baseline` | Two profiles | Diff: red slower, blue faster, by absolute self time or `normalize`d shares. |
| `bench` | Rows with baseline, candidate and optional error columns | Paired bars, error bars, delta column. Overlapping errors are marked `~`. |
| `histogram` | Raw samples, optional series | Distribution with p50/p95/p99 lines. Later series overlay as outlines. |
| `timeline` | Spans with start and end | Trace waterfall, colored by `series`. |

Layout findings a chart knows about (cut-off frames, noisy benchmarks) go into `scene.notes`, and lint reports them.
Profile files reach the MCP server as `profilePath`, read only inside `PLOTTY_IN_DIR` (`src/files.ts`).

Drilldown today means rendering again with a narrower spec (`focus`). Interactive HTML output with tooltips and
click-to-drill comes after the chart set settles.

After that: `combo` (bar + line), `heatmap`, `histogram`, `sparkline`, `kpi` tile, `funnel`,
time axis, annotations (reference lines, callouts), direct labels instead of legends.

Out of scope for v1: **Mermaid**. It draws diagrams (flowcharts, sequences), not data charts.
A themed Mermaid renderer that reuses the tokens is a possible add-on later.

## MCP tools

| Tool | Input | Output |
|---|---|---|
| `render_chart` | `spec`, `format?`, `out?` | PNG image for the agent to look at, lint report, saved path |
| `lint_chart` | `spec` | Issues with `fix` hints, no rendering |
| `chart_schema` | none | Spec reference with examples |

## Self-check loop

```
agent writes spec ─▶ render_chart ─▶ PNG + issues ─▶ agent looks ─┐
        ▲                                                         │
        └──────────── edits spec using fix hints ◀────────────────┘
```

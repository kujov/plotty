# plotty architecture

plotty turns a small JSON spec into a chart and a lint report the agent can act on.

## Goals

1. **Good defaults.** The minimal spec already has a title layout, number formats and a palette.
2. **Built for LLMs.** The schema is small. Errors carry a `fix` hint, not a stack trace.
3. **Self-check loop.** The agent gets a PNG to look at and lint on the real geometry, then fixes the spec.
4. **Themes as tokens.** One theme object restyles every chart.
5. **No browser.** Layout is pure TypeScript. The library, CLI and MCP server share one core.

## Pipeline

```
                 ┌──────────────────────────── core (pure, no I/O) ────────────────────────────┐
 spec (JSON) ──▶ │ validate ──▶ normalize ──▶ layout + chart ──▶ scene graph ──▶ lint            │
                 │  issues[]     series[]     one module per       nodes[]        issues[]      │
                 │  + fix hints               chart type                                         │
                 └──────────────────────────────────────┬──────────────────────────────────────┘
                                                        │
                                ┌───────────────────────┴───────────────────────┐
                                ▼                                               ▼
                           render/svg                                      render/png
                           SVG string                                 resvg, bundled fonts
                                │                                               │
          ┌─────────────────────┼───────────────────────────────────────────────┤
          ▼                     ▼                                               ▼
      library               CLI                                            MCP server
   render(spec)      plotty render, lint                          render_chart returns PNG
                                                                  and the lint report
```

### Why a scene graph

Charts render to a flat list of positioned nodes (`rect`, `line`, `path`, `circle`, `text`) before any
output format exists. This gives three things.

- **Lint on real geometry.** Lint checks label overlap, clipping and contrast on the exact boxes that get
  drawn, not on guesses from the spec.
- **One layout, many outputs.** SVG and PNG share the same layout, and an HTML output can reuse it.
- **Testable.** Layout is a pure function of spec and theme.

## Modules

| Path | Role |
|---|---|
| `src/spec.ts` | Spec types. The public contract. |
| `src/validate.ts` | Spec checks with `did you mean` and `fix` hints. |
| `src/data.ts` | Wide or long rows to series. Coerces numeric strings. |
| `src/profile.ts` | Folded stacks, speedscope JSON and V8 `.cpuprofile` to one call tree. |
| `src/theme.ts` | Theme tokens and presets (`light`, `dark`, `midnight`, `terminal`, `paper`, `spectrum`). |
| `src/scales.ts` | The 12-step OKLCH scales from oklch.fyi that `light` and `dark` are built from. |
| `src/color.ts` | OKLCH to hex, color mixing and contrast. |
| `src/scale.ts` | Nice ticks, linear and band scales. |
| `src/text.ts` | Text measurement with bundled Inter and Geist Mono metrics, and truncation. |
| `src/format.ts` | Number formats: `auto`, `number`, `compact`, `percent`, `currency`. |
| `src/layout.ts` | Header (eyebrow, title, subtitle, KPI), legends, series paints and hatching. |
| `src/charts/` | One module per chart family. Spec and theme in, scene nodes out. |
| `src/scene.ts` | Scene node types and text bounding boxes. |
| `src/lint.ts` | Geometry and design checks on the scene. |
| `src/render/` | Scene to SVG, SVG to PNG. |
| `src/files.ts` | Profile file reads, confined to one folder. |
| `src/index.ts` | Library entry, `render(spec)`. |
| `src/cli.ts` | `plotty render`, `lint`, `schema` and `mcp`. |
| `src/mcp.ts` | MCP server with `render_chart`, `lint_chart` and `chart_schema`. |

## Spec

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

- With wide data, `y` lists columns, one series each.
- With long data, `y` is one column and `series` names the column that splits it.
- `theme` is a preset name or an object like `{ "base": "dark", "palette": [...] }`.

## Chart types

The data charts are `bar` (grouped, stacked, horizontal), `line`, `area` (stacked), `scatter` (with optional
bubble size), `donut` and `pie`.

The performance charts:

| Type | Input | Shows |
|---|---|---|
| `flamegraph` | Folded stacks, speedscope JSON, V8 `.cpuprofile` | Where time goes. Each package gets a palette color, brighter by self time. `focus` zooms into a subtree. |
| `flamegraph` with `baseline` | Two profiles | Red where self time grew, blue where it shrank, by absolute time or `normalize`d shares. |
| `bench` | Rows with baseline, candidate and optional error columns | Paired bars, error bars and a delta column. A difference inside the error bars gets a `~`. |
| `histogram` | Raw samples, optional series | Distribution with p50, p95 and p99 lines. Later series overlay as outlines. |
| `timeline` | Spans with start and end | Trace waterfall, colored by `series`. |

A chart reports findings it knows about during layout, like cut-off frames or noisy benchmarks, in
`scene.notes`, and lint passes them on. The MCP server reads profile files from `profilePath` only inside
`PLOTTY_IN_DIR` (`src/files.ts`).

Drilldown today means rendering again with a narrower spec, such as a deeper `focus`. Interactive HTML output
with tooltips and click-to-drill comes next. After that, the plan is `combo` (bar and line), `heatmap`,
`sparkline`, a KPI tile, `funnel`, a time axis, annotations and direct labels.

Mermaid is out of scope. It draws diagrams like flowcharts, not data charts.

## MCP tools

| Tool | Input | Output |
|---|---|---|
| `render_chart` | `spec`, `out?`, `scale?` | PNG for the agent to look at, lint report, saved path |
| `lint_chart` | `spec` | Issues with `fix` hints, no rendering |
| `chart_schema` | none | Spec reference with examples |

Both spec tools also accept `profilePath` and `baselinePath` in the spec.

## Self-check loop

```
agent writes spec ─▶ render_chart ─▶ PNG + issues ─▶ agent looks ─┐
        ▲                                                         │
        └──────────── edits spec using fix hints ◀────────────────┘
```

# plotty

Beautiful, customizable charts for AI agents. A small JSON spec goes in. A designed chart and a lint
report come out, so the agent can look at its chart, fix what's wrong and render again.

- **Taste by default.** Inter type, quiet grids, rounded bars, careful spacing. The minimal spec already looks good.
- **Built for LLMs.** A small schema. Mistakes come back as fix hints: `Column "mnth" is not in data. Fix: Did you mean "month"?`
- **Self-check.** Lint runs on the real layout: overlapping labels, clipped text, low contrast, too many series.
- **Themes as tokens.** `light`, `dark`, `paper`, or your own palette, fonts sizes and radius.
- **No browser.** Pure TypeScript layout, PNG through resvg with bundled fonts. Library, CLI and MCP server.

## Quick start

```sh
bun install
bun src/cli.ts render examples/specs/bar.json -o bar.png
bun run gallery        # renders every example to examples/out/
```

```json
{
  "type": "bar",
  "title": "Monthly revenue",
  "data": [{ "month": "Jan", "revenue": 42000 }, { "month": "Feb", "revenue": 51000 }],
  "x": "month",
  "y": "revenue",
  "format": "currency"
}
```

## MCP

```json
{ "mcpServers": { "plotty": { "command": "bun", "args": ["/path/to/plotty/src/cli.ts", "mcp"] } } }
```

Tools: `render_chart` (returns the PNG plus issues), `lint_chart`, `chart_schema`.

## Library

```ts
import { render, toPng } from "plotty"

const result = render(spec)
if (result.ok) await Bun.write("chart.png", toPng(result.svg))
console.log(result.issues)
```

## Chart types

`bar` (grouped, stacked, horizontal), `line`, `area` (stacked), `scatter` (bubble size), `donut`, `pie`.

See [ARCHITECTURE.md](ARCHITECTURE.md) for the pipeline and roadmap. Inter is bundled under the SIL Open Font License (`fonts/OFL.txt`).

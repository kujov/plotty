import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js"
import { writeFileSync } from "node:fs"
import { resolve } from "node:path"
import { z } from "zod"
import { SPEC_DOC } from "./docs"
import { formatIssues, render, toPng } from "./index"

// The spec stays loosely typed here so plotty's own validator answers, with fix hints,
// instead of a generic schema error.
const spec = z.record(z.string(), z.unknown()).describe("Chart spec. Call chart_schema for the reference.")

export async function serve() {
  const server = new McpServer({ name: "plotty", version: "0.1.0" })

  server.registerTool(
    "render_chart",
    {
      title: "Render chart",
      description:
        "Render a chart from a JSON spec. Returns the PNG so you can look at it, plus design issues with fix hints. " +
        'Minimal spec: {"type":"bar","data":[{"month":"Jan","sales":120}],"x":"month","y":"sales"}. ' +
        "Look at the image, apply any fix hints, and render again until there are no issues.",
      inputSchema: {
        spec,
        out: z.string().optional().describe("Optional file path to save to. .svg saves SVG, anything else saves PNG."),
        scale: z.number().min(1).max(4).optional().describe("PNG pixel density. Default 2."),
      },
    },
    async ({ spec, out, scale }) => {
      const result = render(spec)
      if (!result.ok) {
        return { isError: true, content: [{ type: "text", text: `Spec has errors:\n${formatIssues(result.issues)}` }] }
      }
      const png = toPng(result.svg, scale ?? 2)
      let saved = ""
      if (out) {
        const path = resolve(out)
        writeFileSync(path, path.endsWith(".svg") ? result.svg : png)
        saved = `\nSaved to ${path}.`
      }
      return {
        content: [
          { type: "image", data: png.toString("base64"), mimeType: "image/png" },
          { type: "text", text: formatIssues(result.issues) + saved },
        ],
      }
    },
  )

  server.registerTool(
    "lint_chart",
    {
      title: "Lint chart",
      description: "Check a chart spec and its layout without returning an image. Returns issues with fix hints.",
      inputSchema: { spec },
    },
    async ({ spec }) => ({ content: [{ type: "text", text: formatIssues(render(spec).issues) }] }),
  )

  server.registerTool(
    "chart_schema",
    { title: "Chart spec reference", description: "Spec fields, chart type guidance and examples. Read before the first render." },
    async () => ({ content: [{ type: "text", text: SPEC_DOC }] }),
  )

  await server.connect(new StdioServerTransport())
}

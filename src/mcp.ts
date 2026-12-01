import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js"
import { lstatSync, writeFileSync } from "node:fs"
import { extname, isAbsolute, relative, resolve } from "node:path"
import { z } from "zod"
import { SPEC_DOC } from "./docs"
import { formatIssues, render, toPng } from "./index"

// The spec stays loosely typed here so plotty's own validator answers, with fix hints,
// instead of a generic schema error.
const spec = z.record(z.string(), z.unknown()).describe("Chart spec. Call chart_schema for the reference.")

// Saves are confined to one directory: the agent picks the path, so it must not reach dotfiles or code.
const OUT_DIR = resolve(process.env.PLOTTY_OUT_DIR ?? process.cwd())

/** Resolves `out` inside OUT_DIR, or returns why it was refused. */
function outputPath(out: string): { path: string } | { error: string } {
  const path = resolve(OUT_DIR, out)
  const rel = relative(OUT_DIR, path)
  if (rel === "" || rel.startsWith("..") || isAbsolute(rel)) return { error: `"out" must stay inside ${OUT_DIR}. Set PLOTTY_OUT_DIR to change it.` }
  if (![".png", ".svg"].includes(extname(path).toLowerCase())) return { error: '"out" must end in .png or .svg.' }
  try {
    if (lstatSync(path).isSymbolicLink()) return { error: `"out" is a symlink. Refusing to write through it.` }
  } catch {
    // Does not exist yet.
  }
  return { path }
}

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
        out: z.string().optional().describe("Optional .png or .svg path, relative to the server's output directory (PLOTTY_OUT_DIR, default: its working directory)."),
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
        const target = outputPath(out)
        if ("error" in target) return { isError: true, content: [{ type: "text", text: target.error }] }
        writeFileSync(target.path, target.path.toLowerCase().endsWith(".svg") ? result.svg : png)
        saved = `\nSaved to ${target.path}.`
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

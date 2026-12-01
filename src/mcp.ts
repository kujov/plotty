import { closeSync, constants, openSync, realpathSync, writeSync } from "node:fs"
import { basename, dirname, extname, isAbsolute, join, relative, resolve } from "node:path"
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js"
import { z } from "zod"
import { SPEC_DOC } from "./docs"
import { loadProfilePaths, readInside } from "./files"
import { formatIssues, render, toPng } from "./index"

// The spec stays loosely typed here so plotty's own validator answers, with fix hints,
// instead of a generic schema error.
const spec = z.record(z.string(), z.unknown()).describe("Chart spec. Call chart_schema for the reference.")

// Saves are confined to one directory: the agent picks the path, so it must not reach dotfiles or code.
const OUT_DIR = resolve(process.env.PLOTTY_OUT_DIR ?? process.cwd())
// Profile reads are confined the same way, to keep the tool from reading arbitrary files.
const IN_DIR = resolve(process.env.PLOTTY_IN_DIR ?? process.cwd())

/** Swaps profilePath/baselinePath for file contents, or returns a tool error. */
function withProfiles(spec: unknown) {
  const loaded = loadProfilePaths(spec, (path) => readInside(IN_DIR, path))
  if ("error" in loaded) {
    return { ok: false as const, result: { isError: true, content: [{ type: "text" as const, text: `${loaded.path}: ${loaded.error}` }] } }
  }
  return { ok: true as const, spec: loaded.spec }
}

const inside = (root: string, path: string) => {
  const rel = relative(root, path)
  return rel !== "" && !rel.startsWith("..") && !isAbsolute(rel)
}

/** Resolves `out` inside OUT_DIR, symlinks included, or returns why it was refused. */
function outputPath(out: string): { path: string } | { error: string } {
  const refuse = { error: `"out" must stay inside ${OUT_DIR}. Set PLOTTY_OUT_DIR to change it.` }
  const lexical = resolve(OUT_DIR, out)
  if (!inside(OUT_DIR, lexical)) return refuse
  if (![".png", ".svg"].includes(extname(lexical).toLowerCase())) return { error: '"out" must end in .png or .svg.' }
  // A symlinked folder under OUT_DIR could point anywhere, so compare real paths.
  let parent: string
  try {
    parent = realpathSync(dirname(lexical))
  } catch {
    return { error: `Folder ${dirname(lexical)} does not exist.` }
  }
  const path = join(parent, basename(lexical))
  return inside(realpathSync(OUT_DIR), path) ? { path } : refuse
}

/** O_NOFOLLOW: refuse if the file itself is a symlink, with no gap between check and write. */
function writeNoFollow(path: string, data: string | Buffer) {
  const fd = openSync(path, constants.O_WRONLY | constants.O_CREAT | constants.O_TRUNC | constants.O_NOFOLLOW, 0o644)
  try {
    writeSync(fd, typeof data === "string" ? Buffer.from(data) : data)
  } finally {
    closeSync(fd)
  }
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
        "Look at the image, apply any fix hints, and render again until there are no issues. " +
        "For flamegraphs, pass profilePath (and baselinePath for a diff) to a file under the server's directory instead of inlining the profile.",
      inputSchema: {
        spec,
        out: z
          .string()
          .optional()
          .describe(
            "Optional .png or .svg path, relative to the server's output directory (PLOTTY_OUT_DIR, default: its working directory).",
          ),
        scale: z.number().min(1).max(4).optional().describe("PNG pixel density. Default 2."),
      },
    },
    async ({ spec: input, out, scale }) => {
      const loaded = withProfiles(input)
      if (!loaded.ok) return loaded.result
      const result = render(loaded.spec)
      if (!result.ok) {
        return { isError: true, content: [{ type: "text", text: `Spec has errors:\n${formatIssues(result.issues)}` }] }
      }
      const png = toPng(result.svg, scale ?? 2)
      let saved = ""
      if (out) {
        const target = outputPath(out)
        if ("error" in target) return { isError: true, content: [{ type: "text", text: target.error }] }
        try {
          writeNoFollow(target.path, target.path.toLowerCase().endsWith(".svg") ? result.svg : png)
        } catch (e) {
          const code = (e as NodeJS.ErrnoException).code
          const text = code === "ELOOP" ? `"out" is a symlink. Refusing to write through it.` : `Could not save: ${(e as Error).message}`
          return { isError: true, content: [{ type: "text", text }] }
        }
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
    async ({ spec: input }) => {
      const loaded = withProfiles(input)
      if (!loaded.ok) return loaded.result
      return { content: [{ type: "text", text: formatIssues(render(loaded.spec).issues) }] }
    },
  )

  server.registerTool(
    "chart_schema",
    { title: "Chart spec reference", description: "Spec fields, chart type guidance and examples. Read before the first render." },
    async () => ({ content: [{ type: "text", text: SPEC_DOC }] }),
  )

  await server.connect(new StdioServerTransport())
}

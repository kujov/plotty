#!/usr/bin/env bun
import { readFileSync, writeFileSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { parseArgs } from "node:util"
import { SPEC_DOC } from "./docs"
import { loadProfilePaths } from "./files"
import { formatIssues, render, toPng } from "./index"

const HELP = `plotty: beautiful charts from a JSON spec

Usage:
  plotty render <spec.json|-> -o <out.png|out.svg> [--scale 2]
  plotty lint <spec.json|->
  plotty schema
  plotty mcp              start the MCP server on stdio

Exit code 1 when the spec has errors. Warnings print but do not fail.`

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: "string", short: "o" },
    scale: { type: "string", default: "2" },
    help: { type: "boolean", short: "h" },
  },
})

const [cmd, file] = positionals

function readSpec(path?: string): unknown {
  if (!path) {
    console.error("Missing spec file. Use - to read stdin.")
    process.exit(2)
  }
  let text: string
  try {
    text = path === "-" ? readFileSync(0, "utf8") : readFileSync(path, "utf8")
  } catch (e) {
    console.error(`Cannot read spec: ${(e as Error).message}`)
    process.exit(2)
  }
  let spec: unknown
  try {
    spec = JSON.parse(text)
  } catch (e) {
    console.error(`Spec is not valid JSON: ${(e as Error).message}`)
    process.exit(1)
  }
  // The CLI runs as the user, so profile paths are read as given, relative to the spec file.
  const base = path === "-" ? process.cwd() : dirname(resolve(path))
  const loaded = loadProfilePaths(spec, (p) => {
    try {
      return { text: readFileSync(resolve(base, p), "utf8") }
    } catch (e) {
      return { error: (e as Error).message }
    }
  })
  if ("error" in loaded) {
    console.error(`${loaded.path}: ${loaded.error}`)
    process.exit(1)
  }
  return loaded.spec
}

switch (values.help ? "help" : cmd) {
  case "render": {
    if (!values.out) {
      console.error("Missing -o <out.png|out.svg>.")
      process.exit(2)
    }
    const result = render(readSpec(file))
    console.error(formatIssues(result.issues))
    if (!result.ok) process.exit(1)
    writeFileSync(values.out, values.out.endsWith(".svg") ? result.svg : toPng(result.svg, Number(values.scale)))
    console.error(`Wrote ${values.out}`)
    break
  }
  case "lint": {
    const result = render(readSpec(file))
    console.log(formatIssues(result.issues))
    if (!result.ok) process.exit(1)
    break
  }
  case "schema":
    console.log(SPEC_DOC)
    break
  case "mcp": {
    const { serve } = await import("./mcp")
    await serve()
    break
  }
  default:
    console.log(HELP)
    if (cmd && cmd !== "help") process.exit(2)
}

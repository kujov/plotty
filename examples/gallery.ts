// Renders every example spec to examples/out/*.png and prints lint findings.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { formatIssues, render, toPng } from "../src/index"

const dir = join(import.meta.dir, "specs")
const out = join(import.meta.dir, "out")
mkdirSync(out, { recursive: true })

for (const file of readdirSync(dir)
  .filter((f) => f.endsWith(".json"))
  .sort()) {
  const spec = JSON.parse(readFileSync(join(dir, file), "utf8"))
  const result = render(spec)
  const name = file.replace(/\.json$/, "")
  console.log(`── ${name}\n${formatIssues(result.issues)}`)
  if (result.ok) writeFileSync(join(out, `${name}.png`), toPng(result.svg))
}

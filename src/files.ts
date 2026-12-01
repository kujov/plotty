import { readFileSync, realpathSync, statSync } from "node:fs"
import { isAbsolute, relative, resolve, sep } from "node:path"

const MAX_BYTES = 64 * 1024 * 1024
export const PROFILE_EXTENSIONS = [".cpuprofile", ".json", ".folded", ".collapsed", ".txt"]

/**
 * Reads a profile only if its real path, symlinks resolved, sits inside `root`, has a profile
 * extension, and has no dot segment. Keeps an agent from pointing it at .env, .git or keys.
 */
export function readInside(root: string, path: string): { text: string } | { error: string } {
  const allowed = `Profiles must end in ${PROFILE_EXTENSIONS.join(", ")} and not sit in a dot folder.`
  const lexical = relative(root, resolve(root, path))
  if (lexical.split(sep).some((seg) => seg.startsWith(".") && seg !== "..")) return { error: allowed }
  if (!PROFILE_EXTENSIONS.some((ext) => lexical.toLowerCase().endsWith(ext))) return { error: allowed }
  let real: string
  try {
    real = realpathSync(resolve(root, path))
  } catch {
    return { error: `File ${path} does not exist.` }
  }
  const rel = relative(realpathSync(root), real)
  if (rel === "" || rel.startsWith("..") || isAbsolute(rel)) return { error: `"${path}" must stay inside ${root}.` }
  // Symlinks can point at a dotfile or another extension, so check the real path too.
  if (rel.split(sep).some((seg) => seg.startsWith("."))) return { error: allowed }
  if (!PROFILE_EXTENSIONS.some((ext) => rel.toLowerCase().endsWith(ext))) return { error: allowed }
  if (statSync(real).size > MAX_BYTES) return { error: `"${path}" is larger than 64 MB.` }
  return { text: readFileSync(real, "utf8") }
}

/** Replaces `profilePath` and `baselinePath` with the file contents, read through `read`. */
export function loadProfilePaths(
  input: unknown,
  read: (path: string) => { text: string } | { error: string },
): { spec: unknown } | { error: string; path: string } {
  if (typeof input !== "object" || input === null || Array.isArray(input)) return { spec: input }
  const spec = { ...(input as Record<string, unknown>) }
  for (const key of ["profile", "baseline"] as const) {
    const pathKey = `${key}Path`
    const path = spec[pathKey]
    if (path === undefined) continue
    if (typeof path !== "string") return { error: `"${pathKey}" must be a file path.`, path: pathKey }
    const file = read(path)
    if ("error" in file) return { error: file.error, path: pathKey }
    spec[key] = file.text
    delete spec[pathKey]
  }
  return { spec }
}

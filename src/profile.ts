/** One node of a merged call tree. `self` and `total` share the profile's unit. */
export interface Frame {
  name: string
  self: number
  total: number
  children: Frame[]
}

export interface Profile {
  root: Frame
  /** "ms", "samples", or the speedscope unit. */
  unit: string
  format: "folded" | "speedscope" | "cpuprofile"
}

export class ProfileError extends Error {
  constructor(
    message: string,
    readonly fix: string,
  ) {
    super(message)
  }
}

interface Builder {
  name: string
  self: number
  children: Map<string, Builder>
}

const node = (name: string): Builder => ({ name, self: 0, children: new Map() })

/** Adds `weight` of self time at the end of `stack` (root first). */
function add(root: Builder, stack: string[], weight: number) {
  let cur = root
  for (const name of stack) {
    let next = cur.children.get(name)
    if (!next) {
      next = node(name)
      cur.children.set(name, next)
    }
    cur = next
  }
  cur.self += weight
}

/** Freezes a builder into frames: totals summed, children sorted by name like flamegraph.pl. */
function freeze(b: Builder): Frame {
  const children = [...b.children.values()].map(freeze).sort((x, y) => (x.name < y.name ? -1 : x.name > y.name ? 1 : 0))
  return { name: b.name, self: b.self, total: b.self + children.reduce((a, c) => a + c.total, 0), children }
}

function folded(text: string): Profile {
  const root = node("all")
  let lines = 0
  for (const raw of text.split("\n")) {
    const line = raw.trim()
    if (!line || line.startsWith("#")) continue
    const m = /^(.*)\s+(\d+(?:\.\d+)?)$/.exec(line)
    if (!m)
      // Errors never quote the input: a profile read from a path could be any file.
      throw new ProfileError(`Folded line ${lines + 1} has no trailing count.`, 'Each line must be "a;b;c 123".')
    add(
      root,
      m[1]!.split(";").filter((f) => f !== ""),
      Number(m[2]),
    )
    lines++
  }
  if (!lines) throw new ProfileError("Folded profile is empty.", 'Send lines like "main;parse;tokenize 42".')
  return { root: freeze(root), unit: "samples", format: "folded" }
}

type Json = Record<string, unknown>

function speedscope(doc: Json): Profile {
  const frames = ((doc.shared as Json | undefined)?.frames ?? []) as { name?: string }[]
  const profiles = (doc.profiles ?? []) as Json[]
  const p = profiles[(doc.activeProfileIndex as number | undefined) ?? 0] ?? profiles[0]
  if (!p) throw new ProfileError("speedscope file has no profiles.", 'Export a profile with at least one entry in "profiles".')
  const name = (i: number) => frames[i]?.name || "(anonymous)"
  const root = node("all")

  if (p.type === "sampled") {
    const samples = (p.samples ?? []) as number[][]
    const weights = (p.weights ?? []) as number[]
    samples.forEach((stack, i) => {
      add(root, stack.map(name), weights[i] ?? 1)
    })
  } else if (p.type === "evented") {
    // Open and close events: the time between two events belongs to the stack open at the time.
    const stack: string[] = []
    let last = (p.startValue as number | undefined) ?? 0
    for (const e of (p.events ?? []) as { type: string; at: number; frame: number }[]) {
      if (stack.length && e.at > last) add(root, stack, e.at - last)
      last = e.at
      if (e.type === "O") stack.push(name(e.frame))
      else if (e.type === "C") stack.pop()
    }
  } else {
    throw new ProfileError("speedscope profile type is not supported.", 'Use a "sampled" or "evented" profile.')
  }
  const unit = typeof p.unit === "string" && p.unit !== "none" ? p.unit : "samples"
  return { root: freeze(root), unit, format: "speedscope" }
}

interface CpuNode {
  id: number
  callFrame?: { functionName?: string }
  children?: number[]
  hitCount?: number
}

function cpuprofile(doc: Json): Profile {
  const nodes = doc.nodes as CpuNode[]
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const parent = new Map<number, number>()
  for (const n of nodes) for (const c of n.children ?? []) parent.set(c, n.id)

  // Self weight per node: time from timeDeltas when present, else sample or hit counts.
  const self = new Map<number, number>()
  const samples = (doc.samples ?? []) as number[]
  const deltas = (doc.timeDeltas ?? []) as number[]
  let unit = "samples"
  if (samples.length) {
    const timed = deltas.length === samples.length
    if (timed) unit = "ms"
    samples.forEach((id, i) => {
      // timeDeltas[i] is the gap before sample i, so sample i lasts until the next one.
      const w = timed ? Math.max(0, deltas[i + 1] ?? deltas[i] ?? 0) / 1000 : 1
      self.set(id, (self.get(id) ?? 0) + w)
    })
  } else {
    for (const n of nodes) if (n.hitCount) self.set(n.id, n.hitCount)
  }

  const label = (n: CpuNode) => n.callFrame?.functionName || "(anonymous)"
  const root = node("all")
  for (const [id, weight] of self) {
    const n = byId.get(id)
    if (!n || weight <= 0) continue
    const stack: string[] = []
    for (let cur: CpuNode | undefined = n; cur; cur = byId.get(parent.get(cur.id) ?? -1)) stack.push(label(cur))
    stack.reverse()
    // V8 puts a synthetic "(root)" on top, and "(idle)" is not CPU work.
    if (stack[0] === "(root)") stack.shift()
    if (stack[0] === "(idle)") continue
    add(root, stack, weight)
  }
  return { root: freeze(root), unit, format: "cpuprofile" }
}

/** Parses folded stacks, speedscope JSON or a V8 .cpuprofile, given as text or parsed JSON. */
export function parseProfile(input: unknown): Profile {
  let doc = input
  if (typeof input === "string") {
    const text = input.trim()
    if (!text.startsWith("{")) return folded(text)
    try {
      doc = JSON.parse(text)
    } catch {
      throw new ProfileError("Profile looks like JSON but does not parse.", "Send valid JSON or folded stacks.")
    }
  }
  if (typeof doc !== "object" || doc === null || Array.isArray(doc)) {
    throw new ProfileError("Profile must be folded text or a JSON object.", "Send folded stacks, speedscope JSON or a .cpuprofile.")
  }
  const json = doc as Json
  if (Array.isArray(json.profiles) && typeof json.shared === "object") return speedscope(json)
  if (Array.isArray(json.nodes)) return cpuprofile(json)
  throw new ProfileError(
    "Unknown profile format.",
    'Supported: folded stacks ("a;b;c 12"), speedscope JSON (with "shared" and "profiles") and V8 .cpuprofile (with "nodes").',
  )
}

/** Largest frame with this name, searched breadth-first. */
export function findFrame(root: Frame, name: string): { frame: Frame; path: string[] } | undefined {
  let best: { frame: Frame; path: string[] } | undefined
  const queue: { frame: Frame; path: string[] }[] = [{ frame: root, path: [] }]
  while (queue.length) {
    const cur = queue.shift()!
    if (cur.frame.name === name && (!best || cur.frame.total > best.frame.total)) best = cur
    for (const c of cur.frame.children) queue.push({ frame: c, path: [...cur.path, cur.frame.name] })
  }
  return best
}

export function depth(f: Frame): number {
  return 1 + Math.max(0, ...f.children.map(depth))
}

/** Every distinct frame name, for "did you mean" hints. */
export function frameNames(root: Frame, out = new Set<string>()): Set<string> {
  out.add(root.name)
  for (const c of root.children) frameNames(c, out)
  return out
}

import { f } from "../charts/common"
import type { Node, Scene } from "../scene"

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

const BASELINE = { alphabetic: "", middle: "central", hanging: "hanging" } as const

function node(n: Node): string {
  switch (n.kind) {
    case "rect":
      return `<rect x="${f(n.x)}" y="${f(n.y)}" width="${f(n.w)}" height="${f(n.h)}"${n.r ? ` rx="${n.r}"` : ""} fill="${n.fill}"/>`
    case "line":
      return `<line x1="${f(n.x1)}" y1="${f(n.y1)}" x2="${f(n.x2)}" y2="${f(n.y2)}" stroke="${n.stroke}" stroke-width="${n.width}"${n.dash ? ` stroke-dasharray="${n.dash}"` : ""} shape-rendering="crispEdges"/>`
    case "path": {
      const stroke = n.stroke ? ` stroke="${n.stroke}" stroke-width="${n.width ?? 1}" stroke-linejoin="round" stroke-linecap="round"` : ""
      return `<path d="${n.d}" fill="${n.fill ?? "none"}"${stroke}${n.opacity !== undefined ? ` opacity="${n.opacity}"` : ""}/>`
    }
    case "circle": {
      const stroke = n.stroke && n.width ? ` stroke="${n.stroke}" stroke-width="${n.width}"` : ""
      return `<circle cx="${f(n.cx)}" cy="${f(n.cy)}" r="${f(n.r)}" fill="${n.fill}"${stroke}${n.opacity !== undefined ? ` fill-opacity="${n.opacity}"` : ""}/>`
    }
    case "text": {
      const attrs = [
        `x="${f(n.x)}"`, `y="${f(n.y)}"`, `font-size="${n.size}"`, `fill="${n.fill}"`,
        n.weight && n.weight !== 400 ? `font-weight="${n.weight}"` : "",
        n.anchor && n.anchor !== "start" ? `text-anchor="${n.anchor}"` : "",
        n.baseline && BASELINE[n.baseline] ? `dominant-baseline="${BASELINE[n.baseline]}"` : "",
        n.rotate ? `transform="rotate(${n.rotate} ${f(n.x)} ${f(n.y)})"` : "",
      ]
      return `<text ${attrs.filter(Boolean).join(" ")}>${esc(n.text)}</text>`
    }
  }
}

export function toSvg(scene: Scene): string {
  const defs = scene.gradients.length
    ? `<defs>${scene.gradients
        .map((g) => `<linearGradient id="${g.id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${g.color}" stop-opacity="${g.from}"/><stop offset="1" stop-color="${g.color}" stop-opacity="${g.to}"/></linearGradient>`)
        .join("")}</defs>`
    : ""
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${scene.width}" height="${scene.height}" viewBox="0 0 ${scene.width} ${scene.height}" font-family="${esc(scene.fontFamily)}">` +
    defs +
    `<rect width="100%" height="100%" fill="${scene.background}"/>` +
    scene.nodes.map(node).join("") +
    `</svg>`
  )
}

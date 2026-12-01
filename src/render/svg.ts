import { f } from "../charts/common"
import type { Node, Scene } from "../scene"

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;")

/** Escaped attribute value. Theme tokens are user input, so every string goes through here. */
const a = (v: string | number) => (typeof v === "number" ? String(f(v)) : esc(v))

const BASELINE = { alphabetic: "", middle: "central", hanging: "hanging" } as const

function node(n: Node): string {
  switch (n.kind) {
    case "rect":
      return `<rect x="${a(n.x)}" y="${a(n.y)}" width="${a(n.w)}" height="${a(n.h)}"${n.r ? ` rx="${a(n.r)}"` : ""} fill="${a(n.fill)}"/>`
    case "line":
      return `<line x1="${a(n.x1)}" y1="${a(n.y1)}" x2="${a(n.x2)}" y2="${a(n.y2)}" stroke="${a(n.stroke)}" stroke-width="${a(n.width)}"${n.dash ? ` stroke-dasharray="${a(n.dash)}"` : ""} shape-rendering="crispEdges"/>`
    case "path": {
      const stroke = n.stroke
        ? ` stroke="${a(n.stroke)}" stroke-width="${a(n.width ?? 1)}" stroke-linejoin="round" stroke-linecap="round"`
        : ""
      return `<path d="${a(n.d)}" fill="${a(n.fill ?? "none")}"${stroke}${n.opacity !== undefined ? ` opacity="${a(n.opacity)}"` : ""}/>`
    }
    case "circle": {
      const stroke = n.stroke && n.width ? ` stroke="${a(n.stroke)}" stroke-width="${a(n.width)}"` : ""
      return `<circle cx="${a(n.cx)}" cy="${a(n.cy)}" r="${a(n.r)}" fill="${a(n.fill)}"${stroke}${n.opacity !== undefined ? ` fill-opacity="${a(n.opacity)}"` : ""}/>`
    }
    case "text": {
      const attrs = [
        `x="${a(n.x)}"`,
        `y="${a(n.y)}"`,
        `font-size="${a(n.size)}"`,
        `fill="${a(n.fill)}"`,
        n.weight && n.weight !== 400 ? `font-weight="${a(n.weight)}"` : "",
        n.anchor && n.anchor !== "start" ? `text-anchor="${n.anchor}"` : "",
        n.baseline && BASELINE[n.baseline] ? `dominant-baseline="${BASELINE[n.baseline]}"` : "",
        n.rotate ? `transform="rotate(${a(n.rotate)} ${a(n.x)} ${a(n.y)})"` : "",
      ]
      return `<text ${attrs.filter(Boolean).join(" ")}>${esc(n.text)}</text>`
    }
  }
}

export function toSvg(scene: Scene): string {
  const defs = scene.gradients.length
    ? `<defs>${scene.gradients
        .map(
          (g) =>
            `<linearGradient id="${a(g.id)}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a(g.color)}" stop-opacity="${a(g.from)}"/><stop offset="1" stop-color="${a(g.color)}" stop-opacity="${a(g.to)}"/></linearGradient>`,
        )
        .join("")}</defs>`
    : ""
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${a(scene.width)}" height="${a(scene.height)}" viewBox="0 0 ${a(scene.width)} ${a(scene.height)}" font-family="${a(scene.fontFamily)}">` +
    defs +
    `<rect width="100%" height="100%" fill="${a(scene.background)}"/>` +
    scene.nodes.map(node).join("") +
    `</svg>`
  )
}

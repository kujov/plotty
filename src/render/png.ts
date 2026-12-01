import { Resvg } from "@resvg/resvg-js"
import { FONT_FILES } from "../text"

/** Rasterize with the bundled Inter files, so pixels match the measured layout. */
export function toPng(svg: string, scale = 2): Buffer {
  const resvg = new Resvg(svg, {
    fitTo: { mode: "zoom", value: scale },
    font: { fontFiles: FONT_FILES, loadSystemFonts: false, defaultFontFamily: "Inter" },
  })
  return resvg.render().asPng()
}

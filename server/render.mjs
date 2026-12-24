import { initWasm, Resvg } from '@resvg/resvg-wasm'
import { cardSVG } from './card.mjs'
let loading
export function renderer(wasm, fontBuffers, logo) {
  return async (card, before, after) => {
    await (loading ||= initWasm(wasm))
    const renderer = new Resvg(cardSVG(card, logo, before, after), {
      font: { fontBuffers, defaultFontFamily: 'Noto Sans Khmer' },
    })
    let img
    try {
      img = renderer.render()
      return img.asPng()
    } finally {
      img?.free()
      renderer.free()
    }
  }
}

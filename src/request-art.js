import { cardSVG } from '../server/card.mjs'
export const asset = (path) => (__PREVIEW__ && globalThis.staffDemo?.asset(path)) || path
const cache = new Map()
async function source(url) {
  if (!url || url.startsWith('data:')) return url
  if (cache.has(url)) return cache.get(url)
  const res = await fetch(url)
  if (!res.ok) throw Error('PHOTO')
  const blob = await res.blob()
  const data = await new Promise((ok, fail) => {
    const reader = new FileReader()
    reader.onload = () => ok(reader.result)
    reader.onerror = fail
    reader.readAsDataURL(blob)
  })
  if (url === '/logo.png' || url.endsWith('.woff2')) cache.set(url, data)
  return data
}
export async function renderBrowser(card, first, last) {
  const [logo, font, latin, before, after] = await Promise.all(
    ['/logo.png', '/noto-sans-khmer.woff2', '/inter.woff2', first, last].map((p) =>
      source(p && asset(p)),
    ),
  )
  const svg = cardSVG(card, logo, before, after).replace(
    '><rect',
    '><style>@font-face{font-family:"Noto Sans Khmer";src:url(' +
      font +
      ') format("woff2");font-weight:100 900}@font-face{font-family:"Noto Sans";src:url(' +
      latin +
      ') format("woff2");font-weight:100 900}</style><rect',
  )
  const img = new Image()
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  await img.decode()
  const canvas = document.createElement('canvas')
  canvas.width = 1200
  canvas.height = 1500
  canvas.getContext('2d').drawImage(img, 0, 0)
  return canvas.toDataURL('image/png')
}

import worker from './worker.mjs'
import { renderer } from './render.mjs'
import wasm from './resvg.wasm'
import regular from './fonts/NotoSansKhmer-Regular.ttf'
import bold from './fonts/NotoSansKhmer-Bold.ttf'
import latin from './fonts/NotoSans-Latin.ttf'
import logo from '../public/logo.png'
const renderCard = renderer(wasm, [regular, bold, latin], logo)
export default {
  fetch(req, env, ctx) {
    return worker.fetch(req, { ...env, renderCard }, ctx)
  },
  scheduled(evt, env, ctx) {
    return worker.scheduled(evt, { ...env, renderCard }, ctx)
  },
}

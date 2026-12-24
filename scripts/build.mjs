import { blankFile, sampleFile } from '../server/import-format.mjs'
import { build } from 'esbuild'
import { gzipSync } from 'node:zlib'
import { readFileSync, writeFileSync, cpSync, copyFileSync, mkdirSync, rmSync } from 'node:fs'
rmSync('dist', { recursive: true, force: true })
mkdirSync('dist')
cpSync('public', 'dist', { recursive: true })
const decoder = 'node_modules/heic-to/dist/csp/heic-to.js'
if (process.env.VERCEL) copyFileSync(decoder, 'dist/heic.js')
else writeFileSync('dist/heic.js.gz', gzipSync(readFileSync(decoder), { level: 9 }))
copyFileSync('node_modules/heic-to/LICENSE', 'dist/heic-license.txt')
// Only the Worker serves the authenticated workbook endpoint.
if (process.env.VERCEL)
  for (const f of [blankFile, sampleFile]) rmSync('dist/' + f, { force: true })
for (const [family, file] of [
  ['inter', 'inter-latin'],
  ['noto-sans-khmer', 'noto-sans-khmer-khmer'],
]) {
  const dir = 'node_modules/@fontsource-variable/' + family + '/'
  copyFileSync(dir + 'files/' + file + '-wght-normal.woff2', 'dist/' + family + '.woff2')
  copyFileSync(dir + 'LICENSE', 'dist/' + family + '-license.txt')
}
await build({
  entryPoints: ['src/app.jsx'],
  bundle: true,
  format: 'esm',
  outfile: 'dist/app.js',
  minify: true,
  jsx: 'automatic',
  external: ['/*.woff2', '/*.webp', '/heic.js'],
  define: {
    __PREVIEW__: JSON.stringify(process.env.PREVIEW === '1'),
    'process.env.NODE_ENV': '"production"',
  },
  target: ['es2022'],
})
mkdirSync('.wrangler', { recursive: true })
copyFileSync('node_modules/@resvg/resvg-wasm/index_bg.wasm', '.wrangler/resvg.wasm')
await build({
  entryPoints: ['server/cloud.mjs'],
  loader: { '.ttf': 'binary', '.png': 'dataurl' },
  external: ['./resvg.wasm'],
  bundle: true,
  format: 'esm',
  outfile: '.wrangler/worker.mjs',
  minify: true,
  target: ['es2022'],
})

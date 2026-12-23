import { build } from 'esbuild'
import { cpSync, copyFileSync, mkdirSync, rmSync } from 'node:fs'
rmSync('dist', { recursive: true, force: true })
mkdirSync('dist')
cpSync('public', 'dist', { recursive: true })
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
  external: ['/*.woff2', '/*.webp'],
  define: { 'process.env.NODE_ENV': '"production"' },
  target: ['es2022'],
})
await build({
  entryPoints: ['server/worker.mjs'],
  bundle: true,
  format: 'esm',
  outfile: '.wrangler/worker.mjs',
  minify: true,
  target: ['es2022'],
})

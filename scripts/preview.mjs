// Standalone review build. No deployment or network credentials. Use only a new database.
import { build } from 'esbuild'
import {
  readFileSync as read,
  writeFileSync as write,
  mkdirSync,
  mkdtempSync,
  rmSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomBytes } from 'node:crypto'
import { credential, verifier } from '../server/password.mjs'
import { makeDB } from './db.mjs'
const directory = mkdtempSync(join(tmpdir(), 'staff-review-'))
const path = join(directory, 'mock.sqlite')
const { sql } = makeDB(path)
const password = 'RoomDemo2026!'
const pepper = randomBytes(36).toString('hex')
const roles = [
  ['staff', 'សុខ ដារ៉ា', 'Sok Dara', 'staff', 'general'],
  ['officer', 'លី សុភា', 'Ly Sophea', 'officer', 'hr_staff'],
  ['manager', 'ម៉ៅ វណ្ណា', 'Mao Vanna', 'admin', 'hr_admin_head'],
  ['lead', 'កែវ មករា', 'Keo Makara', 'lead', 'department_head'],
  ['tech', 'ចាន់ រិទ្ធី', 'Chan Rithy', 'tech', 'general'],
  ['newstaff', 'មាស ស្រីពៅ', 'Meas Sreypov', 'staff', 'general'],
]
for (const [i, [user, name, en, role, pos]] of roles.entries()) {
  const salt = randomBytes(12).toString('hex')
  const pass = await verifier(await credential(user, password), salt, pepper)
  sql
    .prepare(
      'INSERT INTO users(id,username,name,name_km,name_en,emp,role,salt,pass,position,dept,unit) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',
    )
    .run(
      user,
      user,
      name,
      name,
      en,
      'DEMO-0' + (i + 1),
      role === 'lead' ? 'tech' : role,
      salt,
      pass,
      pos,
      ['tech', 'lead'].includes(role)
        ? 'Maintenance'
        : role === 'staff'
          ? 'Operations'
          : 'Human Resources',
      'Kirirom',
    )
}
sql.exec("INSERT INTO maintenance_heads VALUES('lead')")
for (const [i, prefix] of ['SS', 'SL', 'SB', 'DL', 'DC', 'KS'].entries()) {
  for (let j = 0; j < 5; j++) {
    const room = prefix + String((i === 0 ? 17 : 1) + j).padStart(2, '0')
    sql
      .prepare(
        "INSERT INTO rooms(id,village,building,number,category,capacity) VALUES(?,?,'',?,'shared',?)",
      )
      .run(room, 'V0' + (i + 1), room, j === 1 && i === 0 ? 1 : 2 + (j % 2))
  }
}
sql.exec(
  "INSERT INTO stays(id,user_id,room_id,arrival) VALUES('demo-stay','staff','SS18',datetime('now','-15 days'))",
)
sql.close()
const data = {
  db: read(path).toString('base64'),
  password,
  pepper,
  roles: roles.map(([id, name, en, role]) => ({ id, name, en, role })),
  assets: {},
  wasm: read('node_modules/sql.js/dist/sql-wasm.wasm').toString('base64'),
}
rmSync(directory, { recursive: true })
for (const [file, type] of Object.entries({
  'logo.png': 'image/png',
  'kirirom.webp': 'image/webp',
  'inter.woff2': 'font/woff2',
  'noto-sans-khmer.woff2': 'font/woff2',
  'Staff_Accommodation_Import_Sample.xlsx':
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'Staff_Accommodation_Import_Template.xlsx':
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
})) {
  data.assets['/' + file] = 'data:' + type + ';base64,' + read('dist/' + file).toString('base64')
}
const config = {
  bundle: true,
  write: false,
  minify: true,
  target: 'es2022',
  format: 'iife',
  platform: 'browser',
  define: { __PREVIEW__: 'true', 'process.env.NODE_ENV': '"production"' },
}
const runtime = (
  await build({
    ...config,
    entryPoints: ['scripts/preview-runtime.js'],
    plugins: [
      {
        name: 'demo-session',
        setup(b) {
          // The offline adapter holds a private cookie jar because local HTML has no HTTP server.
          b.onLoad({ filter: /server[\\/]worker\.mjs$/ }, (args) => ({
            contents: read(args.path, 'utf8')
              .replaceAll("'Cookie'", "'X-Demo-Auth'")
              .replaceAll("'Set-Cookie'", "'X-Demo-Cookie'"),
            loader: 'js',
          }))
        },
      },
    ],
  })
).outputFiles[0].text
const app = (
  await build({
    ...config,
    entryPoints: ['src/app.jsx'],
    jsx: 'automatic',
    outdir: 'review',
    external: ['/*.woff2', '/*.webp', '/heic.js'],
  })
).outputFiles
let css = app
  .find((o) => o.path.endsWith('css'))
  .text.replace(/url\(["']?(\/[^"')]+)["']?\)/g, (s, p) => 'url(' + data.assets[p] + ')')
const script = app
  .find((o) => o.path.endsWith('js'))
  .text.replaceAll('import("/heic.js")', 'import(window.staffDemo.heic())')
data.heic = read('dist/heic.js.gz').toString('base64')
const boot =
  read('node_modules/sql.js/dist/sql-wasm.js', 'utf8') +
  '\n;' +
  runtime +
  '\n;window.prepareDemo().then(()=>{' +
  script +
  '}).catch(err=>{document.getElementById("root").textContent="សូមបើកឯកសារនេះក្នុង Chrome ឬ Edge • Open this file in Chrome or Edge. "+err.message})'
const licenses = [
  'node_modules/sql.js/LICENSE',
  'dist/heic-license.txt',
  'dist/inter-license.txt',
  'dist/noto-sans-khmer-license.txt',
  'node_modules/react/LICENSE',
  'node_modules/lucide-react/LICENSE',
  'node_modules/fflate/LICENSE',
  'node_modules/papaparse/LICENSE',
]
  .map((path) => read(path, 'utf8'))
  .join('\n')
const html =
  '<!doctype html><html lang="km"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; connect-src data: blob:; script-src \'unsafe-inline\' \'wasm-unsafe-eval\' blob:; style-src \'unsafe-inline\'; img-src data: blob:; font-src data:; worker-src blob:; base-uri \'none\'; form-action \'none\'"><title>Staff Accommodation System • Preview</title><style>' +
  css +
  '</style></head><body><div id="root"><p style="padding:35px">កំពុងរៀបចំកំណែសាកល្បង… · Open this downloaded file in Chrome or Edge.</p></div><script type="application/json" id="files">' +
  JSON.stringify(data) +
  '</script><script>' +
  boot.replace(/<\\?\/script/gi, '<\\/script') +
  '</script><!--' +
  licenses.replaceAll('--', '- -') +
  '--></body></html>'
mkdirSync('review', { recursive: true })
write('review/Staff_Accommodation_Preview.html', html)
console.log('Offline preview', html.length)

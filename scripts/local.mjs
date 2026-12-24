import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { makeDB, seed } from './db.mjs'
import worker from '../server/worker.mjs'
const port = Number(process.env.PORT || 4173),
  origin = 'http://127.0.0.1:' + port
const DB = makeDB(process.env.DB_PATH || 'local.sqlite')
const PEPPER = process.env.LOCAL_PEPPER
await seed(DB, PEPPER, process.env.LOCAL_ADMIN, process.env.LOCAL_PASSWORD)
const types = {
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  html: 'text/html; charset=UTF-8',
  js: 'text/javascript',
  gz: 'application/gzip',
  css: 'text/css',
  webp: 'image/webp',
  png: 'image/png',
  woff2: 'font/woff2',
  webmanifest: 'application/manifest+json',
}
const ASSETS = {
  fetch(req) {
    let path = new URL(req.url).pathname
    if (path === '/') path = '/index.html'
    const type = types[path.split('.').pop()]
    if (!/^\/[a-zA-Z0-9._-]+$/.test(path) || !type) return new Response('Missing', { status: 404 })
    try {
      return new Response(readFileSync('dist' + path), { headers: { 'content-type': type } })
    } catch {
      return new Response('Missing', { status: 404 })
    }
  },
}
createServer(async (req, res) => {
  try {
    const input = []
    for await (const chunk of req) input.push(chunk)
    const r = await worker.fetch(
      new Request(origin + req.url, {
        headers: req.headers,
        method: req.method,
        body: input.length ? Buffer.concat(input) : undefined,
      }),
      {
        DB,
        PEPPER,
        LOCAL: 'yes',
        ASSETS,
        PUBLIC_BASE: origin,
        ...Object.fromEntries(
          [
            'DOC_FOLDER',
            'EMPLOYEE_FOLDER',
            'FAMILY_FOLDER',
            'ARCHIVE_FOLDER',
            'PROFILE_SHEET',
            'CLEAN_FOLDER',
          ].map((name) => [name, process.env[name]]),
        ),
      },
    )
    res.writeHead(r.status, Object.fromEntries(r.headers))
    res.end(Buffer.from(await r.arrayBuffer()))
  } catch {
    res.writeHead(500)
    res.end()
  }
}).listen(port, '127.0.0.1', () => console.log(origin))

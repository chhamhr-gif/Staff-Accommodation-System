import worker from '../server/worker.mjs'
import { makeCard, timeNow } from '../server/workflow.mjs'
const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
const fromBytes = (b) => {
  let s = ''
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192))
  return 'data:image/jpeg;base64,' + btoa(s)
}
function adapter(sql) {
  function prepare(q) {
    let params = []
    function execute() {
      const s = sql.prepare(q)
      try {
        s.bind(params.map((v) => (v instanceof ArrayBuffer ? new Uint8Array(v) : v)))
        const results = []
        while (s.step()) results.push(s.getAsObject())
        return { results, meta: { changes: sql.getRowsModified() } }
      } finally {
        s.free()
      }
    }
    return {
      bind(...args) {
        params = args
        return this
      },
      async first() {
        return execute().results[0]
      },
      all: execute,
      run: execute,
      execute,
    }
  }
  function batch(stmts) {
    sql.run('BEGIN IMMEDIATE')
    try {
      const results = stmts.map((s) => s.execute())
      sql.run('COMMIT')
      return results
    } catch (e) {
      sql.run('ROLLBACK')
      throw e
    }
  }
  return { prepare, batch }
}
function sample(fixed) {
  const canvas = document.createElement('canvas')
  canvas.width = 820
  canvas.height = 480
  const g = canvas.getContext('2d')
  g.fillStyle = fixed ? '#d4eee2' : '#d9e9f0'
  g.fillRect(0, 0, 820, 480)
  g.strokeStyle = '#fff9'
  g.lineWidth = 4
  for (let y = 0; y < 481; y += 160) for (let x = 0; x < 820; x += 164) g.strokeRect(x, y, 164, 160)
  g.fillStyle = '#f8fafc'
  g.beginPath()
  g.ellipse(455, 452, 353, 73, 0, 0, Math.PI * 2)
  g.fill()
  g.fillStyle = '#809da4'
  g.beginPath()
  g.ellipse(455, 469, 281, 63, 0, 0, Math.PI * 2)
  g.fill()
  g.lineCap = 'round'
  g.lineJoin = 'round'
  function stroke(color, w, ...path) {
    g.strokeStyle = color
    g.lineWidth = w
    g.beginPath()
    path.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
    g.stroke()
  }
  g.fillStyle = '#3b5663'
  g.beginPath()
  g.ellipse(213, 200, 33, 76, 0, 0, Math.PI * 2)
  g.fill()
  for (const [color, w, dy] of [
    ['#415964', 61, 0],
    ['#9cb4ba', 50, 0],
    ['#e0eaed', 24, -10],
  ]) {
    stroke(color, w, [214, 200 + dy], [483, 200 + dy], [524, 230 + dy], [524, 261 + dy])
    stroke(color, w * 0.65, [318, 194], [318, 117 + dy])
    stroke(color, w * 0.6, [246, 117 + dy], [390, 117 + dy])
  }
  if (!fixed) {
    g.fillStyle = '#228ac6'
    for (let y of [324, 399]) {
      g.beginPath()
      g.moveTo(524, y - 25)
      g.bezierCurveTo(468, y + 42, 580, y + 42, 524, y - 25)
      g.fill()
    }
  } else {
    g.fillStyle = '#007754'
    g.beginPath()
    g.arc(652, 298, 49, 0, Math.PI * 2)
    g.fill()
    stroke('#fff', 11, [631, 297], [646, 314], [677, 277])
  }
  g.fillStyle = '#0e483e'
  g.font = 'bold 24px sans-serif'
  g.fillText('SS18   /   DEMO', 30, 47)
  return canvas.toDataURL('image/jpeg', 0.82)
}
function seed(sql) {
  const at = timeNow()
  const p = sample(false)
  const photo = bytes(p.split(',')[1])
  const reason = 'ក្បាលរ៉ូប៊ីណេក្នុងបន្ទប់ទឹកលេចទឹក ទោះបីបិទរួចក៏ដោយ។'
  sql.run(
    "INSERT INTO requests(id,type,user_id,stay_id,room_id,item,detail,created) VALUES('MR-0027','repair','staff','demo-stay','SS18','ប្រព័ន្ធទឹក',?,?)",
    [reason, at],
  )
  sql.run("INSERT INTO photos(id,req,stage,content) VALUES('P-DEMO','MR-0027','before',?)", [photo])
  sql.run(
    "INSERT INTO request_events(id,req,version,cycle,actor,actor_name,actor_role,action,prior,state,photo,detail,created) VALUES('EV-DEMO','MR-0027',1,1,'staff','សុខ ដារ៉ា','staff','request','','pending','P-DEMO',?,?)",
    [reason, at],
  )
  const card = makeCard(
    {
      id: 'MR-0027',
      item: 'ប្រព័ន្ធទឹក',
      type: 'repair',
      detail: reason,
      created: at,
      state: 'pending',
    },
    { name_km: 'សុខ ដារ៉ា', position: 'general' },
    { km: 'ភូមិស្រស់ស្រាយ រំហើយ', number: 'SS18' },
    null,
    [],
    'request',
    { before: 'P-DEMO' },
  )
  sql.run(
    "INSERT INTO alert_jobs(id,req,version,kind,actor,payload,status,destination) VALUES('demo-alert','MR-0027',1,'auto','staff',?,'preview','preview')",
    [JSON.stringify(card)],
  )
}
function request(req) {
  return new Promise((ok, fail) => {
    req.onsuccess = () => ok(req.result)
    req.onerror = () => fail(req.error)
  })
}
window.prepareDemo = async () => {
  const files = JSON.parse(document.getElementById('files').textContent)
  const SQL = await window.initSqlJs({ wasmBinary: bytes(files.wasm) })
  let db,
    cookie = '',
    sql,
    version = 0
  const name = 'staff-room-review-' + files.pepper.slice(0, 15)
  try {
    const r = indexedDB.open(name, 1)
    r.onupgradeneeded = () => r.result.createObjectStore('records')
    db = await request(r)
  } catch {}
  async function load() {
    if (!db) return
    const row = await request(db.transaction('records').objectStore('records').get('database'))
    if (row && row.version > version) {
      version = row.version
      sql?.close()
      sql = new SQL.Database(row.data)
      sql.run('PRAGMA foreign_keys=ON')
    }
  }
  async function save() {
    if (!db) return
    const data = sql.export()
    sql.run('PRAGMA foreign_keys=ON')
    const tx = db.transaction('records', 'readwrite')
    const records = tx.objectStore('records')
    const prev = await request(records.get('database'))
    if (prev && prev.version !== version) {
      tx.abort()
      await load()
      throw Error('STALE')
    }
    await request(records.put({ data, version: version + 1 }, 'database'))
    version++
  }
  await load()
  if (!sql) {
    sql = new SQL.Database(bytes(files.db))
    sql.run('PRAGMA foreign_keys=ON')
    seed(sql)
    await save()
  }
  const blobs = new Map()
  function asset(path) {
    if (!path) return ''
    if (files.assets[path]) return files.assets[path]
    if (path.startsWith('/api/workbook/')) return files.assets[path.slice(13)]
    if (!path.startsWith('/api/')) return path
    return blobs.get(path) || ''
  }
  let queued = Promise.resolve()
  async function send(path, init = {}) {
    await load()
    const headers = new Headers(init.headers)
    headers.set('X-Demo-Auth', cookie)
    const req = new Request('https://staff-preview.invalid' + path, { ...init, headers })
    const res = await worker.fetch(req, { DB: adapter(sql), LOCAL: 'yes', PEPPER: files.pepper })
    const h = res.headers.get('X-Demo-Cookie')
    if (h) {
      cookie = h.split(';')[0]
      blobs.clear()
    }
    if (init.method === 'POST') await save()
    if (path === '/api/state' && res.ok) {
      const state = await res.clone().json()
      const dbi = adapter(sql)
      for (const [k, table, array] of [
        ['photo', 'photos', state.photos],
        ['cleanPhoto', 'cleaning_photos', state.cleanPhotos],
        ['portrait', 'portraits', state.directory?.pictures],
      ]) {
        for (const p of array || []) {
          const url = '/api/' + k + '/' + p.id
          if (!blobs.has(url)) {
            const row = await dbi
              .prepare('SELECT content FROM ' + table + ' WHERE id=?')
              .bind(p.id)
              .first()
            if (row) blobs.set(url, fromBytes(row.content))
          }
        }
      }
    }
    return res
  }
  const heicModule = await new Response(
    new Blob([bytes(files.heic)]).stream().pipeThrough(new DecompressionStream('gzip')),
  ).blob()
  const url = URL.createObjectURL(new Blob([heicModule], { type: 'text/javascript' }))
  window.staffDemo = {
    roles: files.roles,
    password: files.password,
    sample,
    asset,
    heic: () => url,
    fetch: (...a) => {
      const res = queued.then(() => send(...a))
      queued = res.catch(() => {})
      return res
    },
  }
}

import { roomChoice } from './allocation.mjs'
import { profileFeed, profileScript, profileConfig } from './profile-sync.mjs'
import { directory, residentService } from './residents.mjs'
import { cleaningExport, cleaningScript } from './clean-sync.mjs'
import { operate, khDay } from './operations.mjs'
import { blankFile, sampleFile } from './import-format.mjs'
import {
  residentTypes,
  positions,
  positionCode,
  roomNumber,
  numberKey,
  canLiveAlone,
  normalize,
  villageIndex,
} from './housing.mjs'
import { handleImport } from './import-data.mjs'
import { verifier, hex } from './password.mjs'
import { snapshot, googleSnapshot, bridge } from './sync.mjs'
const day = 86400000
const id = (prefix = '') => prefix + hex(crypto.getRandomValues(new Uint8Array(10)))
const sha = async (x) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(x)))
function equal(a, b) {
  if (!a || !b || a.length !== b.length) return false
  let d = 0
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return !d
}
function must(ok, code = 'INVALID', status = 400) {
  if (!ok) throw Object.assign(new Error(code), { code, status })
}
const guard = (test) => must(test, 'DENIED', 403)
const str = (s, n = 96, optional = false) => {
  must(
    typeof s === 'string' &&
      s.trim().length <= n &&
      (optional || !!s.trim()) &&
      !/[\u0000-\u0008]/.test(s),
  )
  return s.trim()
}
const number = (s, min, max) => {
  const x = Number(s)
  must(s !== '' && Number.isInteger(x) && x >= min && x <= max)
  return x
}
const choice = (v, opts) => {
  must(opts.includes(v))
  return v
}
const username = (s) => {
  s = str(s, 64).toLowerCase()
  must(/^[a-z0-9][a-z0-9._@-]{2,63}$/.test(s))
  return s
}
const proof = (v) => {
  must(typeof v === 'string' && /^[a-f0-9]{64}$/.test(v))
  return v
}
const json = (v, headers = {}) =>
  Response.json(v, {
    headers: { 'Cache-Control': 'no-store, private', 'X-Content-Type-Options': 'nosniff', ...headers },
  })
const publicUser = 'id,username,name,name_km,name_en,emp,unit,dept,role,active,resident_type,position'
const photoSql = `SELECT id,req,stage,created FROM photos`
const pending = ['pending', 'reviewed', 'assigned', 'working', 'done']
const photoData = (s) => {
  must(
    typeof s === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(s) && s.length < 720000,
    'PHOTO',
  )
  const b = Uint8Array.from(atob(s.slice(23)), (c) => c.charCodeAt(0))
  must(
    b.length >= 80 &&
      b[0] === 255 &&
      b[1] === 216 &&
      b[b.length - 2] === 255 &&
      b[b.length - 1] === 217,
    'PHOTO',
  )
  return b.buffer
}
const defHeaders = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(self),microphone=(),geolocation=()',
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; connect-src 'self'",
}
async function route(req, env) {
  const { pathname } = new URL(req.url)
  if (!pathname.startsWith('/api/')) {
    if (!env.ASSETS) return new Response('Missing static files', { status: 503 })
    if (decodeURIComponent(pathname).toLowerCase().endsWith('.xlsx'))
      return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } })
    if (pathname === '/heic.js' && req.method === 'GET') {
      const source = await env.ASSETS.fetch(new Request(new URL('/heic.js.gz', req.url)))
      if (!source.ok || !source.body) return new Response('Not found', { status: 404 })
      return new Response(source.body.pipeThrough(new DecompressionStream('gzip')), {
        headers: {
          ...defHeaders,
          'Content-Type': 'text/javascript',
          'Cache-Control': 'public, max-age=86400',
        },
      })
    }
    let r = await env.ASSETS.fetch(req)
    if (r.headers.get('content-type')?.includes('spreadsheetml'))
      return new Response('Not found', { status: 404 })
    let res = new Response(r.body, r)
    for (let [k, v] of Object.entries(defHeaders)) res.headers.set(k, v)
    return res
  }
  const db = env.DB
  const st = (sql, ...a) => db.prepare(sql).bind(...a)
  const one = (sql, ...a) => st(sql, ...a).first()
  const all = async (sql, ...a) => (await st(sql, ...a).all()).results
  const run = (sql, ...a) => st(sql, ...a).run()
  const now = Date.now()
  const op = pathname.slice(5)
  const cfg = (key) => one('SELECT value FROM settings WHERE key=?', key).then((v) => v?.value)
  const set = (key, value) =>
    st(
      'INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',
      key,
      value,
    )
  const photo = async (file, clean = false) => {
    const pic = await one(
      clean === 'resident'
        ? 'SELECT content FROM portraits WHERE id=?'
        : clean
          ? 'SELECT content FROM cleaning_photos WHERE id=?'
          : 'SELECT content FROM photos WHERE id=?',
      file,
    )
    must(pic, 'MISSING', 404)
    return new Response(new Uint8Array(pic.content), {
      headers: {
        'Content-Type': 'image/jpeg',
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
        'Cross-Origin-Resource-Policy': 'same-origin',
      },
    })
  }
  if (op === 'profileSync' || op.startsWith('profileSync/')) {
    const auth = req.headers.get('Authorization') || ''
    guard(
      /^Bearer [a-f0-9]{80}$/.test(auth) && equal(await sha(auth.slice(7)), await cfg('profileHash')),
    )
    if (op === 'profileSync' && req.method === 'GET') return json(await profileFeed(db))
    if (op.startsWith('profileSync/photo/') && req.method === 'GET')
      return photo(op.slice('profileSync/photo/'.length), 'resident')
    if (op === 'profileSync/ok' && req.method === 'POST') {
      const payload = await req.text()
      must(payload.length < 12000)
      const { sheet, links } = JSON.parse(payload)
      must(sheet === env.PROFILE_SHEET && Array.isArray(links) && links.length <= 25)
      const updates = links.map((pair) => {
        must(Array.isArray(pair) && pair.length === 2)
        const [pid, fid] = pair
        must(
          /^PP-[0-9a-f]{20}$/.test(pid) &&
            typeof fid === 'string' &&
            /^[a-zA-Z0-9_-]{10,150}$/.test(fid),
        )
        return st('UPDATE portraits SET drive_id=? WHERE id=? AND drive_id IS NULL', fid, pid)
      })
      await db.batch([...updates, set('profileTime', String(now))])
      return json({ ok: true })
    }
    guard(false)
  }
  if (op === 'cleanSync' || op.startsWith('cleanSync/')) {
    const auth = req.headers.get('authorization') || ''
    guard(
      auth.startsWith('Bearer ') &&
        auth.length === 87 &&
        equal(await sha(auth.slice(7)), await cfg('cleanHash')),
    )
    if (op === 'cleanSync' && req.method === 'GET') return json(await cleaningExport(db))
    if (op.startsWith('cleanSync/photo/') && req.method === 'GET')
      return photo(op.slice('cleanSync/photo/'.length), true)
    if (op === 'cleanSync/ok' && req.method === 'POST') {
      const payload = await req.text()
      must(payload.length <= 12000)
      const { links, sheet, folder } = JSON.parse(payload)
      const validId = (s) => typeof s === 'string' && /^[a-zA-Z0-9_-]{10,150}$/.test(s)
      must(validId(sheet) && validId(folder) && Array.isArray(links) && links.length <= 25)
      const list = links.map(([pid, file]) => {
        must(validId(file) && validId(pid))
        return st(
          "UPDATE cleaning_photos SET drive_url=? WHERE id=? AND drive_url=''",
          'https://drive.google.com/file/d/' + file + '/view',
          pid,
        )
      })
      await db.batch([
        ...list,
        set('cleanSheet', sheet),
        set('cleanFolder', folder),
        set('cleanTime', String(now)),
      ])
      return json({ ok: true })
    }
    guard(false)
  }
  if (op === 'sync' || op.startsWith('sync/')) {
    const auth = req.headers.get('authorization') || ''
    guard(
      auth.startsWith('Bearer ') &&
        auth.length > 65 &&
        equal(await sha(auth.slice(7)), await cfg('syncHash')),
    )
    if (op === 'sync' && req.method === 'GET') return json(await googleSnapshot(db))
    if (op === 'sync/ok' && req.method === 'POST') {
      await set('syncTime', String(now)).run()
      return json({ ok: true })
    }
    if (op.startsWith('sync/photo/') && req.method === 'GET') return photo(op.slice(11))
    guard(false)
  }
  let b = {}
  if (req.method === 'POST') {
    guard(
      req.headers.get('X-Staff-App') === '1' &&
        req.headers.get('content-type')?.startsWith('application/json'),
    )
    const origin = req.headers.get('origin')
    guard(!origin || origin === new URL(req.url).origin || (env.UI_ORIGIN && origin === env.UI_ORIGIN))
    const importing = op === 'importCheck' || op === 'importData'
    const maxBytes =
      op === 'placement'
        ? 12582912
        : op === 'cleanActual'
          ? 4500000
          : importing
            ? 6 * 1024 * 1024
            : 810000
    const tooLarge = importing ? 'TOO_LARGE' : 'PHOTO'
    must(Number(req.headers.get('content-length') || 0) < maxBytes, tooLarge, 413)
    const raw = await req.text()
    must(new TextEncoder().encode(raw).length < maxBytes, tooLarge, 413)
    try {
      b = JSON.parse(raw)
    } catch {
      must(false)
    }
    must(b && typeof b === 'object' && !Array.isArray(b))
  } else
    guard(
      req.method === 'GET' &&
        (op === 'state' ||
          op.startsWith('photo/') ||
          op.startsWith('cleanPhoto/') ||
          op.startsWith('portrait/') ||
          op.startsWith('workbook/')),
    )
  const cookieName = env.LOCAL === 'yes' ? 'staffLocal' : '__Host-staff'
  const cookie = (val, t) =>
    cookieName +
    '=' +
    val +
    '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' +
    t +
    (env.LOCAL === 'yes' ? '' : '; Secure')
  const token =
    (req.headers.get('Cookie') || '')
      .split(';')
      .map((x) => x.trim())
      .find((x) => x.startsWith(cookieName + '='))
      ?.split('=')[1] || ''
  const hash = await sha(token)
  if (op === 'login') {
    const user = username(b.username),
      v = proof(b.proof)
    const limit = async (key, max) => {
      let row = await one(
        'INSERT INTO attempts VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET n=CASE WHEN expires<? THEN 1 ELSE n+1 END,expires=CASE WHEN expires<? THEN excluded.expires ELSE expires END RETURNING n',
        key,
        now + 600000,
        now,
        now,
      )
      must(row.n <= max, 'SLOW', 429)
    }
    const ip = await sha('ip:' + (req.headers.get('CF-Connecting-IP') || 'local'))
    const uk = await sha('user:' + user)
    await limit(ip, 70)
    await limit(uk, 10)
    const entry = await one('SELECT * FROM users WHERE username=?', user)
    const match = await verifier(v, entry?.salt || id(), env.PEPPER)
    must(entry?.active && equal(entry.pass, match), 'LOGIN', 401)
    must(!entry.reset_by || entry.reset_by > now, 'EXPIRED', 401)
    const val = id() + id() + id() + id(),
      age = entry.reset_by ? 900 : 28800
    const result = await db.batch([
      st('DELETE FROM attempts WHERE key=? OR expires<?', uk, now),
      st('DELETE FROM sessions WHERE expires<? OR token=?', now, hash),
      st(
        'INSERT INTO sessions SELECT ?,id,? FROM users WHERE id=? AND active=1 AND pass=?',
        await sha(val),
        now + age * 1000,
        entry.id,
        match,
      ),
    ])
    must(result[2].meta.changes === 1, 'LOGIN', 401)
    return json({ ok: true }, { 'Set-Cookie': cookie(val, age) })
  }
  if (op === 'logout') {
    await run('DELETE FROM sessions WHERE token=?', hash)
    return json({ ok: true }, { 'Set-Cookie': cookie('', 0) })
  }
  const me =
    token &&
    (await one(
      'SELECT u.* FROM users u JOIN sessions s ON u.id=s.user_id WHERE s.token=? AND s.expires>? AND u.active=1 AND (u.reset_by=0 OR u.reset_by>?)',
      hash,
      now,
      now,
    ))
  must(me, 'AUTH', 401)
  const { pass, salt, reset_by, previous_position, ...profile } = me
  const admin = me.role === 'admin',
    hr = admin || me.role === 'officer'
  const audit = (action, ref = '', note = '') =>
    st('INSERT INTO audit(actor,action,ref,note) VALUES(?,?,?,?)', me.id, action, ref, note)
  const ok = () => json({ ok: true })
  const change = async (list, ref, note = '') => {
    await db.batch([...list, audit(op, ref, note)])
    return ok()
  }
  const passPair = async (v) => {
    const salt = id()
    return [salt, await verifier(proof(v), salt, env.PEPPER)]
  }
  if (op === 'password') {
    if (!reset_by) {
      const attempts = await one(
        'INSERT INTO attempts VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET n=CASE WHEN expires<? THEN 1 ELSE n+1 END,expires=CASE WHEN expires<? THEN excluded.expires ELSE expires END RETURNING n',
        'pw' + me.id,
        now + 600000,
        now,
        now,
      )
      must(attempts.n <= 8, 'SLOW', 429)
    }
    must(equal(await verifier(proof(b.old), salt, env.PEPPER), pass), 'LOGIN', 400)
    must(b.old !== b.proof, 'SAME')
    const [s, p] = await passPair(b.proof)
    const result = await db.batch([
      st('UPDATE users SET salt=?,pass=?,reset_by=0 WHERE id=? AND pass=?', s, p, me.id, pass),
      st('DELETE FROM sessions WHERE user_id=?', me.id),
      audit('password', me.id),
    ])
    must(result[0].meta.changes, 'STALE', 409)
    return json({ ok: true }, { 'Set-Cookie': cookie('', 0) })
  }
  if (reset_by && op === 'state') return json({ me: profile, reset: true })
  guard(!reset_by)
  const resident = residentService({ st, one, id, me, must, number, str, choice, photoData, change })
  if (op.startsWith('portrait/')) {
    guard(hr && req.method === 'GET')
    return photo(op.slice('portrait/'.length), 'resident')
  }
  if (['residentEdit', 'bulkPortrait'].includes(op)) {
    guard(hr && req.method === 'POST')
    return resident.edit(b, op === 'bulkPortrait')
  }
  if (op.startsWith('workbook/')) {
    guard(hr && req.method === 'GET')
    const filename = op.slice('workbook/'.length)
    must(filename === blankFile || filename === sampleFile, 'MISSING', 404)
    const asset = await env.ASSETS.fetch(new Request(new URL('/' + filename, req.url)))
    must(asset.ok, 'MISSING', 404)
    return new Response(asset.body, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Cache-Control': 'private, no-store',
        'Content-Disposition': 'attachment; filename="' + filename + '"',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  }
  if (op === 'importCheck' || op === 'importData') {
    guard(hr)
    return json(await handleImport(db, me, b.rows, op === 'importData'))
  }
  if (['placement', 'cleanPlan', 'cleanActual', 'roomKind'].includes(op)) {
    guard(hr && req.method === 'POST')
    return operate(op, b, {
      db,
      me,
      must,
      str,
      number,
      choice,
      one,
      st,
      audit,
      id,
      photoData,
      json,
      resident,
    })
  }
  if (op.startsWith('cleanPhoto/')) {
    guard(hr && req.method === 'GET')
    return photo(op.slice(11), true)
  }
  const scope = hr ? '1' : me.role === 'tech' ? '(r.user_id=?1 OR r.tech=?1)' : 'r.user_id=?1'
  const args = hr ? [] : [me.id]
  if (op.startsWith('photo/')) {
    const pid = op.slice(6)
    guard(
      await one(
        'SELECT p.id FROM photos p JOIN requests r ON r.id=p.req WHERE ' + scope + ' AND p.id=?',
        ...args,
        pid,
      ),
    )
    return photo(pid)
  }
  if (op === 'villageRooms') {
    guard(hr && req.method === 'POST')
    const village = str(b.village, 12)
    must(await one('SELECT id FROM villages WHERE id=? AND active=1', village), 'VILLAGE')
    const rooms = await all(
      'SELECT id,number,village,available,private_use,used,capacity,free FROM occupancy WHERE village=? AND available=1 AND private_use=0 AND free>0 ORDER BY number',
      village,
    )
    return json({ rooms })
  }
  if (op === 'state') {
    const [rooms, users, stays, requests, keys, inventory, photos, history, villages] =
      await Promise.all([
        all(
          (hr
            ? 'SELECT o.*,l.kind FROM occupancy o LEFT JOIN room_labels l ON l.room_id=o.id '
            : 'SELECT * FROM occupancy ') +
            (hr
              ? ''
              : 'WHERE available=1 AND village IN (SELECT village FROM rooms WHERE id IN (SELECT room_id FROM stays WHERE user_id=? AND departure IS NULL))') +
            ' ORDER BY village,number',
          ...args,
        ),
        hr ? all('SELECT ' + publicUser + ' FROM users ORDER BY name') : [profile],
        all('SELECT * FROM stays ' + (hr ? '' : 'WHERE user_id=?') + ' ORDER BY arrival DESC', ...args),
        all(
          'SELECT r.*,x.number AS location,y.number AS destination ' +
            (hr
              ? ",(SELECT actor FROM audit a WHERE a.ref=r.id AND a.action IN ('placement','approve') ORDER BY a.id DESC LIMIT 1) AS actor "
              : '') +
            ' FROM requests r LEFT JOIN rooms x ON x.id=r.room_id LEFT JOIN rooms y ON y.id=r.target WHERE ' +
            scope +
            ' ORDER BY r.created DESC',
          ...args,
        ),
        all(
          'SELECT * FROM roomkeys ' + (hr ? '' : 'WHERE user_id=?') + ' ORDER BY issued DESC',
          ...args,
        ),
        all(
          'SELECT * FROM inventory ' +
            (hr
              ? ''
              : 'WHERE room_id IN (SELECT room_id FROM stays WHERE departure IS NULL AND user_id=?)') +
            ' ORDER BY item',
          ...args,
        ),
        all(
          hr
            ? photoSql
            : 'SELECT p.id,p.req,p.stage,p.created FROM photos p JOIN requests r ON p.req=r.id WHERE ' +
                scope,
          ...args,
        ),
        admin
          ? all(
              'SELECT a.action,a.ref,a.created,u.name FROM audit a LEFT JOIN users u ON a.actor=u.id ORDER BY a.id DESC LIMIT 50',
            )
          : [],
        all('SELECT * FROM villages ORDER BY id'),
      ])
    const [cleaning, cleanPhotos, revisions] = hr
      ? await Promise.all([
          all('SELECT * FROM cleaning ORDER BY planned DESC,created DESC'),
          all('SELECT id,activity,drive_url,created FROM cleaning_photos ORDER BY created'),
          all('SELECT * FROM cleaning_revisions ORDER BY version DESC'),
        ])
      : [[], [], []]
    const sync = admin
      ? {
          profiles: {
            sheet: env.PROFILE_SHEET || '',
            folder: env.DOC_FOLDER || '',
            time: await cfg('profileTime'),
            enabled: !!(await cfg('profileHash')),
          },
          clean: {
            sheet: await cfg('cleanSheet'),
            folder: await cfg('cleanFolder'),
            time: await cfg('cleanTime'),
            enabled: !!(await cfg('cleanHash')),
          },
          sheet: env.SHEET_ID || '',
          folder: env.FOLDER_ID || '',
          time: await cfg('syncTime'),
          enabled: Boolean(await cfg('syncHash')),
        }
      : null
    return json({
      me: profile,
      ...(hr ? { directory: await directory(all) } : {}),
      villages: hr ? villages : villages.filter((v) => rooms.some((r) => r.village === v.id)),
      rooms,
      users,
      stays,
      requests,
      keys,
      inventory,
      photos,
      history,
      cleaning,
      cleanPhotos,
      revisions,
      today: khDay(),
      sync,
    })
  }
  if (op === 'village') {
    guard(admin)
    const km = str(b.km, 90),
      en = str(b.en, 90),
      active = number(b.active, 0, 1)
    const existing = await all('SELECT * FROM villages ORDER BY id')
    const vid = b.id
      ? str(b.id, 12)
      : 'V' + String(1 + Math.max(0, ...existing.map((v) => Number(v.id.slice(1))))).padStart(2, '0')
    must(!b.id || existing.some((v) => v.id === vid))
    must(![km, en].some((s) => /^[=+@-]|[\r\n\t]|^V\d+$/i.test(s)) && normalize(km) !== normalize(en))
    const names = villageIndex(existing.filter((v) => v.id !== vid))
    must(!names.has(normalize(km)) && !names.has(normalize(en)), 'DUPLICATE', 409)
    return change(
      [
        b.id
          ? st('UPDATE villages SET km=?,en=?,active=? WHERE id=?', km, en, active, vid)
          : st('INSERT INTO villages(km,en,active,id) VALUES(?,?,?,?)', km, en, active, vid),
      ],
      vid,
    )
  }
  if (op === 'residentProfile') {
    guard(admin)
    const uid = str(b.id)
    const type = choice(b.resident_type, Object.keys(residentTypes))
    const pos = choice(positionCode(b.position), Object.keys(positions))
    must(await one('SELECT id FROM users WHERE id=?', uid))
    const list = [st('UPDATE users SET resident_type=?,position=? WHERE id=?', type, pos, uid)]
    if ('name_km' in b || 'name_en' in b) {
      const km = str(b.name_km || '', 96, true),
        en = str(b.name_en || '', 96, true)
      must(km || en)
      list.push(st('UPDATE users SET name=?,name_km=?,name_en=? WHERE id=?', km || en, km, en, uid))
    }
    if (b.contact) {
      const stay = await one('SELECT id FROM stays WHERE user_id=? AND departure IS NULL', uid)
      list.push(...resident.details(uid, stay?.id || null, 0, b.contact, { account: true }))
    }
    return change(list, uid)
  }
  if (op === 'user') {
    guard(admin)
    let uid = id('U-'),
      role = choice(b.role, ['staff', 'tech', 'officer', 'admin'])
    const km = str(b.name_km || '', 96, true),
      en = str(b.name_en || '', 96, true)
    const name = str(b.name || km || en),
      emp = str(b.emp, 40),
      handle = username(b.username)
    let [s, p] = await passPair(b.proof)
    return change(
      [
        st(
          'INSERT INTO users(id,name,emp,username,unit,dept,role,salt,pass,reset_by,resident_type,position,name_km,name_en) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
          uid,
          name,
          emp,
          handle,
          str(b.unit || '', 90, true),
          str(b.dept || '', 90, true),
          role,
          s,
          p,
          now + 7 * day,
          choice(b.resident_type, Object.keys(residentTypes)),
          choice(positionCode(b.position ?? 'general'), Object.keys(positions)),
          km,
          en,
        ),
        ...(b.contact ? resident.details(uid, null, 0, b.contact, { account: true }) : []),
      ],
      uid,
    )
  }
  if (op === 'access' || op === 'reset') {
    guard(admin && b.id !== me.id)
    const uid = str(b.id)
    const victim = await one('SELECT id FROM users WHERE id=?', uid)
    must(victim)
    const stmt =
      op === 'access'
        ? st('UPDATE users SET active=? WHERE id=?', number(b.active, 0, 1), uid)
        : st(
            'UPDATE users SET salt=?,pass=?,reset_by=? WHERE id=?',
            ...(await passPair(b.proof)),
            now + 7 * day,
            uid,
          )
    return change([stmt, st('DELETE FROM sessions WHERE user_id=?', uid)], uid)
  }
  if (op === 'room') {
    guard(hr)
    let rid = b.id ? str(b.id) : id('R-')
    const cap = number(b.capacity, 1, 200),
      available = number(b.available, 0, 1)
    if (b.id) {
      must(await one('SELECT id FROM rooms WHERE id=?', rid))
      return change(
        [st('UPDATE rooms SET capacity=?,available=? WHERE id=?', cap, available, rid)],
        rid,
      )
    }
    const village = str(b.village, 90)
    const v = villageIndex(await all('SELECT * FROM villages WHERE active=1')).get(normalize(village))
    must(v, 'VILLAGE')
    const num = str(roomNumber(str(b.number, 40)), 40)
    must(!/^[=+@-]|[\r\n\t]/.test(num))
    must(
      !(await all('SELECT number FROM rooms')).some((r) => numberKey(r.number) === numberKey(num)),
      'ROOM_EXISTS',
      409,
    )
    return change(
      [
        st(
          "INSERT INTO rooms(id,village,building,number,category,capacity,available) VALUES(?,?,'',?,'shared',?,?)",
          rid,
          v.id,
          num,
          cap,
          available,
        ),
      ],
      rid,
    )
  }
  const validatePrivate = async (uid, privateUse, family, target) => {
    if (privateUse) {
      const u = await one('SELECT position FROM users WHERE id=?', uid)
      must(canLiveAlone(u?.position) && family === 0, 'PRIVATE_ROLE')
    }
    if (target) {
      const room = await one('SELECT used,private_use FROM occupancy WHERE id=?', target)
      must(room, 'STAY')
      must(!room.private_use && (!privateUse || room.used === 0), 'PRIVATE_BUSY', 409)
    }
  }
  if (op === 'request') {
    const type = choice(b.type, ['checkin', 'transfer', 'checkout', 'repair', 'replace'])
    const uid = hr && b.user_id ? str(b.user_id) : me.id
    const current = await one('SELECT * FROM stays WHERE user_id=? AND departure IS NULL', uid)
    must(type === 'checkin' ? !current : !!current, 'STAY')
    const repair = ['repair', 'replace'].includes(type),
      allocation = ['checkin', 'transfer'].includes(type)
    const target = allocation && b.target ? str(b.target) : null
    if (target) {
      const r = await one('SELECT * FROM occupancy WHERE id=?', target)
      guard(
        r &&
          r.available &&
          (hr ||
            (current &&
              (await one(
                'SELECT id FROM rooms WHERE id=? AND village=?',
                current.room_id,
                r.village,
              )))),
      )
      must(target !== current?.room_id, 'STAY')
    }
    const family = allocation ? number(b.family ?? 0, 0, 30) : current.family
    const privateUse = allocation ? number(b.private_use ?? 0, 0, 1) : 0
    if (privateUse) guard(hr)
    if (allocation) await validatePrivate(uid, privateUse, family, target)
    const rid = id(repair ? 'MR-' : 'AC-')
    const list = [
      st(
        'INSERT INTO requests(id,type,user_id,stay_id,room_id,target,family,item,detail,private_use) VALUES(?,?,?,?,?,?,?,?,?,?)',
        rid,
        type,
        uid,
        current?.id || null,
        current?.room_id || null,
        target,
        family,
        repair ? str(b.item, 90) : '',
        str(b.detail || '', 500, !repair),
        privateUse,
      ),
    ]
    if (repair)
      list.push(
        st(
          'INSERT INTO photos(id,req,stage,content) VALUES(?,?,?,?)',
          id('P-'),
          rid,
          'before',
          photoData(b.photo),
        ),
      )
    return change(list, rid, type)
  }
  if (op === 'decision') {
    const rid = str(b.id),
      a = str(b.action),
      r = await one('SELECT * FROM requests WHERE id=?', rid)
    must(r && r.version === b.version && pending.includes(r.state), 'STALE', 409)
    const repair = ['repair', 'replace'].includes(r.type)
    let state,
      privateUse = r.private_use,
      tech = r.tech,
      target = r.target,
      note = str(b.notes || '', 500, true),
      addPhoto = false
    if (a === 'cancel') {
      guard(r.user_id === me.id && r.state === 'pending')
      state = 'cancelled'
    } else if (a === 'reject') {
      guard(hr && ['pending', 'reviewed'].includes(r.state))
      must(note)
      state = 'rejected'
    } else if (a === 'review') {
      guard(hr && r.state === 'pending')
      state = 'reviewed'
    } else if (a === 'approve') {
      guard(admin && r.state === 'reviewed')
      if (repair) {
        tech = str(b.tech)
        must(await one("SELECT id FROM users WHERE id=? AND role='tech' AND active=1", tech))
        state = 'assigned'
      } else {
        if (r.type !== 'checkout') {
          target = str(b.target || target)
          must(target !== r.room_id, 'STAY')
          privateUse = number(b.private_use ?? r.private_use, 0, 1)
          await validatePrivate(r.user_id, privateUse, r.family, target)
          const room = await one(
            'SELECT o.* FROM occupancy o JOIN villages v ON o.village=v.id WHERE o.id=? AND v.active=1',
            target,
          )
          const village = b.villageFilter === undefined ? room?.village : str(b.villageFilter, 12)
          must(room && room.village === village, 'VILLAGE', 409)
          must(
            roomChoice(room, { village, currentRoom: r.room_id, family: r.family, privateUse }),
            'FULL',
            409,
          )
        }
        state = 'closed'
      }
    } else if (a === 'accept') {
      guard(me.id === tech && r.state === 'assigned')
      state = 'working'
    } else if (a === 'complete') {
      guard(me.id === tech && r.state === 'working')
      must(note)
      state = 'done'
      addPhoto = true
    } else if (a === 'close' || a === 'reopen') {
      guard((r.user_id === me.id || admin) && r.state === 'done')
      if (a === 'reopen') must(note)
      state = a === 'close' ? 'closed' : 'working'
    } else guard(false)
    let list = [
      st(
        'UPDATE requests SET state=?,tech=?,target=?,private_use=?,notes=?,updated=CURRENT_TIMESTAMP,version=version+1 WHERE id=? AND version=?',
        state,
        tech,
        target,
        privateUse,
        note || r.notes,
        rid,
        r.version,
      ),
    ]
    if (addPhoto)
      list.push(
        st(
          "INSERT INTO photos(id,req,stage,content) SELECT ?,?,'after',? WHERE changes()=1",
          id('P-'),
          rid,
          photoData(b.photo),
        ),
      )
    list.push(
      st(
        'INSERT INTO audit(actor,action,ref,note) SELECT ?,?,?,? WHERE changes()=1',
        me.id,
        a,
        rid,
        note,
      ),
    )
    const rs = await db.batch(list)
    must(rs[0].meta.changes === 1, 'STALE', 409)
    return ok()
  }
  if (op === 'key') {
    guard(hr)
    if (b.id)
      return change(
        [
          st(
            "UPDATE roomkeys SET state=?,finished=CURRENT_TIMESTAMP WHERE id=? AND state='issued'",
            choice(b.state, ['returned', 'lost']),
            str(b.id),
          ),
        ],
        b.id,
        b.state,
      )
    const uid = str(b.user_id),
      current = await one('SELECT room_id FROM stays WHERE user_id=? AND departure IS NULL', uid)
    must(current, 'STAY')
    return change(
      [
        st(
          'INSERT INTO roomkeys(id,user_id,room_id,tag) VALUES(?,?,?,?)',
          id('K-'),
          uid,
          current.room_id,
          str(b.tag, 48),
        ),
      ],
      uid,
    )
  }
  if (op === 'inventory') {
    guard(hr)
    let item = str(b.item, 90),
      rid = str(b.room_id)
    return change(
      [
        st(
          'INSERT INTO inventory(id,room_id,item,qty,cond) VALUES(?,?,?,?,?) ON CONFLICT(room_id,item) DO UPDATE SET qty=excluded.qty,cond=excluded.cond,updated=CURRENT_TIMESTAMP',
          id('I-'),
          rid,
          item,
          number(b.qty, 1, 5000),
          choice(b.cond, ['good', 'damaged', 'replaced']),
        ),
      ],
      rid,
      item,
    )
  }
  if (op === 'report') {
    guard(hr)
    return json(
      await snapshot(db, b.village ? str(b.village, 12) : '', b.language === 'km' ? 'km' : 'en'),
    )
  }
  if (op === 'profileConnect') {
    guard(
      admin &&
        env.PUBLIC_BASE &&
        Object.values(profileConfig(env)).every(
          (x) => typeof x === 'string' && /^[a-zA-Z0-9_-]{10,150}$/.test(x),
        ),
    )
    const key = id() + id() + id() + id()
    await db.batch([set('profileHash', await sha(key)), set('profileTime', ''), audit(op)])
    return json({ script: profileScript(env, key) })
  }
  if (op === 'profileDisconnect') {
    guard(admin)
    return change(
      [st("DELETE FROM settings WHERE key IN ('profileHash','profileTime')")],
      'profileSync',
    )
  }
  if (op === 'cleanConnect') {
    guard(admin && env.PUBLIC_BASE)
    const key = id() + id() + id() + id()
    const script = cleaningScript(
      env.PUBLIC_BASE,
      key,
      await cfg('cleanSheet'),
      (await cfg('cleanFolder')) || env.CLEAN_FOLDER,
      env.DOC_FOLDER,
    )
    await db.batch([set('cleanHash', await sha(key)), set('cleanTime', ''), audit(op)])
    return json({ script })
  }
  if (op === 'cleanDisconnect') {
    guard(admin)
    return change([st("DELETE FROM settings WHERE key IN ('cleanHash','cleanTime')")], 'cleanSync')
  }
  if (op === 'connect') {
    guard(admin && env.SHEET_ID && env.FOLDER_ID && env.PUBLIC_BASE)
    const key = id() + id() + id() + id()
    await db.batch([set('syncHash', await sha(key)), set('syncTime', ''), audit('connect')])
    return json({ script: bridge(env, key) })
  }
  if (op === 'disconnect') {
    guard(admin)
    return change([st("DELETE FROM settings WHERE key IN ('syncHash','syncTime')")], 'sync')
  }
  must(false, 'MISSING', 404)
}
export default {
  async fetch(request, env) {
    try {
      return await route(request, env)
    } catch (e) {
      let code = e.status
        ? e.code
        : [
            'PAIR',
            'PRIVATE_ROLE',
            'PRIVATE_BUSY',
            'PRIVATE_ACTIVE',
            'VILLAGE_BUSY',
            'VILLAGE',
            'FULL',
            'KEY_PENDING',
            'STALE',
            'INACTIVE',
          ].find((s) => e.message?.includes(s))
      if (!code && e.message?.includes('UNIQUE')) code = 'DUPLICATE'
      if (!code && env.LOCAL === 'yes') console.warn(e.message)
      return Response.json(
        { error: code || 'ERROR' },
        { status: e.status || (code ? 409 : 500), headers: { 'Cache-Control': 'no-store' } },
      )
    }
  },
}

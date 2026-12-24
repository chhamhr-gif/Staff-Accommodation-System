import { telephone } from './contact.mjs'
import {
  residentTypes,
  positions,
  modes,
  codeFor,
  canLiveAlone,
  numberKey,
  roomNumber,
  normalize,
  villageIndex,
} from './housing.mjs'
import { sheets, sheetNames, permitted, maxRows } from './import-format.mjs'

const limits = {
  Rooms: [90, 40, 4, 20],
  Employees: [40, 96, 64, 90, 90, 64, 64, 96, 96, 40, 40, 180],
  Stays: [96, 40, 40, 10, 10, 3, 500, 40],
  Keys: [96, 96, 48, 10, 20, 10],
  Inventory: [96, 96, 90, 5, 20, 10],
}
const lower = (s) => s.toLowerCase()
const tuple = (...a) => JSON.stringify(a.map(lower))
const index = (a, k = 'id') => new Map(a.map((r) => [lower(r[k]), r]))
const localDay = (s) =>
  s ? new Date(Date.parse(s.replace(' ', 'T') + 'Z') + 25200000).toISOString().slice(0, 10) : ''
const midnight = (s) =>
  s ? new Date(s + 'T00:00:00+07:00').toISOString().slice(0, 19).replace('T', ' ') : null
const isDate = (s) =>
  /^(?:19|20|21)\d\d-\d\d-\d\d$/.test(s) &&
  Number.isFinite(Date.parse(s)) &&
  new Date(s).toISOString().slice(0, 10) === s
const valid = (ok, code = 'INVALID', status = 400) => {
  if (!ok) throw Object.assign(new Error(code), { code, status })
}

// One parameter per chunk, with all table and column names defined by this module.
function insertStatements(db, table, columns, rows) {
  const values = columns.split(',').map((_, i) => `json_extract(value,'$[${i}]')`)
  const sql = `INSERT INTO ${table}(${columns}) SELECT ${values.join(',')} FROM json_each(?)`
  const list = []
  for (let i = 0; i < rows.length; i += 200)
    list.push(db.prepare(sql).bind(JSON.stringify(rows.slice(i, i + 200))))
  return list
}

export async function handleImport(db, actor, input, save = false) {
  valid(input && typeof input === 'object' && !Array.isArray(input))
  valid(['admin', 'officer'].includes(actor.role), 'DENIED', 403)
  let count = 0
  for (const [sheet, rows] of Object.entries(input)) {
    valid(sheetNames.includes(sheet) && Array.isArray(rows))
    valid(!rows.length || permitted(actor.role, sheet), 'DENIED', 403)
    count += rows.length
    valid(count <= maxRows, 'TOO_LARGE', 413)
  }
  valid(count > 0, 'EMPTY')
  const errors = []
  const prepared = {}
  const counts = {}
  for (const sheet of sheetNames) {
    const { cols } = sheets[sheet]
    const usedRows = new Set()
    prepared[sheet] = []
    for (const rec of input[sheet] || []) {
      valid(
        rec &&
          Number.isSafeInteger(rec.row) &&
          rec.row > 0 &&
          rec.row <= 1048576 &&
          !usedRows.has(rec.row),
      )
      usedRows.add(rec.row)
      valid(
        Array.isArray(rec.values) &&
          (rec.values.length === cols.length ||
            (sheet === 'Employees' && [7, 9].includes(rec.values.length))) &&
          rec.values.every((s) => typeof s === 'string'),
      )
      const values = cols.map((_, i) => (rec.values[i] || '').trim())
      const issues = new Set()
      const fail = (field, code, info) => {
        if (issues.has(field)) return
        issues.add(field)
        errors.push({ sheet, row: rec.row, field, code, info })
      }
      for (const [i, v] of values.entries()) {
        const [, , required, , rule] = cols[i]
        if (!v) {
          if (required) fail(i, 'REQUIRED')
          continue
        }
        if (v.length > limits[sheet][i]) fail(i, 'LENGTH', limits[sheet][i])
        else if (sheet === 'Employees' && [9, 10].includes(i)) {
          if (!telephone(v)) fail(i, 'PHONE')
        } else if (sheet === 'Employees' && i === 11 && /[\\/]/.test(v)) fail(i, 'PLAIN')
        else if (/^[=+@-]|[\u0000-\u001F\u007F]/.test(v)) fail(i, 'PLAIN')
        else if (rule === 'date') {
          if (!isDate(v)) fail(i, 'DATE')
        } else if (rule && typeof rule === 'object' && !Array.isArray(rule)) {
          if (!codeFor(rule, v))
            fail(
              i,
              'CHOICE',
              Object.values(rule)
                .map((pair) => pair[1])
                .join(' / '),
            )
        } else if (Array.isArray(rule)) {
          if (typeof rule[0] === 'number') {
            if (!/^\d+$/.test(v) || +v < rule[0] || +v > rule[1]) fail(i, 'RANGE', rule.join('–'))
          } else if (!rule.some((x) => lower(x) === lower(v))) fail(i, 'CHOICE', rule.join(' / '))
        }
      }
      if (sheet === 'Employees' && !/^[a-z0-9][a-z0-9._@-]{2,63}$/i.test(values[2])) fail(2, 'USERNAME')
      if (!issues.size) prepared[sheet].push({ values, fail, issues })
    }
    if (usedRows.size) counts[sheet] = usedRows.size
  }
  // Read only linking fields, never password data. Preview and confirm always use a fresh snapshot.
  const [rooms, users, stays, keys, items, villages] = (
    await db.batch(
      [
        'SELECT id,village,number,available,capacity,used,private_use FROM occupancy',
        'SELECT id,username,emp,active,position FROM users',
        'SELECT id,user_id,room_id,arrival,departure,private_use FROM stays',
        'SELECT id,room_id,tag,state FROM roomkeys',
        'SELECT id,room_id,item FROM inventory',
        'SELECT * FROM villages WHERE active=1',
      ].map((q) => db.prepare(q)),
    )
  ).map((r) => r.results)
  const villageNames = villageIndex(villages),
    roomMap = new Map(rooms.map((r) => [numberKey(r.number), r])),
    employeeMap = index(users, 'emp'),
    stayMap = index(stays)
  const names = new Set(users.map((u) => lower(u.username)))

  const activeKeys = new Set(
    keys.filter((k) => k.state === 'issued').map((k) => tuple(k.room_id, k.tag)),
  )
  const stock = new Set(items.map((i) => tuple(i.room_id, i.item)))
  const keyIds = new Set(keys.map((x) => lower(x.id))),
    itemIds = new Set(items.map((x) => lower(x.id)))
  const addRooms = [],
    addUsers = [],
    addContacts = [],
    addStays = [],
    addKeys = [],
    addStock = []
  for (const {
    values: [village, num, capacity, status],
    fail,
    issues,
  } of prepared.Rooms) {
    const v = villageNames.get(normalize(village))
    const key = numberKey(num)
    if (!v) fail(0, 'VILLAGE')
    if (roomMap.has(key)) fail(1, 'ROOM_EXISTS')
    if (issues.size) continue
    const available = lower(status) === 'offline' ? 0 : 1
    const id = 'R-' + crypto.randomUUID()
    roomMap.set(key, { id, available, capacity: +capacity, used: 0, private_use: 0 })
    addRooms.push([id, v.id, '', roomNumber(num), 'shared', +capacity, available])
  }
  for (const {
    values: [emp, name, user, unit, department, resident, job, km, en, phone, emergency, filename],
    fail,
    issues,
  } of prepared.Employees) {
    if (employeeMap.has(lower(emp))) fail(0, 'DUPLICATE')
    if (names.has(lower(user))) fail(2, 'DUPLICATE')
    if (issues.size) continue
    const id = 'U-' + crypto.randomUUID()
    const position = codeFor(positions, job)
    employeeMap.set(lower(emp), { id, active: 1, position })
    names.add(lower(user))
    // No valid verifier exists until an administrator issues an individual password.
    if (phone || emergency || filename)
      addContacts.push([id, telephone(phone) || '', telephone(emergency) || '', filename])
    addUsers.push([
      id,
      lower(user),
      name,
      emp,
      unit,
      department,
      'staff',
      '!',
      crypto.randomUUID(),
      codeFor(residentTypes, resident),
      position,
      km,
      en,
    ])
  }
  const periods = new Map()
  function remember(uid, from, to) {
    if (!periods.has(uid)) periods.set(uid, [])
    periods.get(uid).push([from, to])
  }
  const roomHistory = new Map()
  const noteRoom = (room, start, end, solo) => {
    if (!roomHistory.has(room)) roomHistory.set(room, [])
    roomHistory.get(room).push({ start, end, solo })
  }
  for (const stay of stays) {
    const start = localDay(stay.arrival),
      end = localDay(stay.departure)
    remember(stay.user_id, start, end)
    noteRoom(stay.room_id, start, end, stay.private_use)
  }
  for (const {
    values: [id, emp, rid, start, end, family, reason, mode],
    fail,
    issues,
  } of prepared.Stays) {
    const person = employeeMap.get(lower(emp))
    const room = roomMap.get(numberKey(rid))
    const solo = codeFor(modes, mode) === 'private' ? 1 : 0
    if (solo && (!canLiveAlone(person?.position) || Number(family) !== 0)) fail(7, 'PRIVATE_ROLE')
    if (
      room &&
      roomHistory
        .get(room.id)
        ?.some((p) => (solo || p.solo) && (!p.end || start < p.end) && (!end || p.start < end))
    )
      fail(2, 'PRIVATE_BUSY')
    if (stayMap.has(lower(id))) fail(0, 'DUPLICATE')
    if (!person || (!end && !person.active)) fail(1, 'EMPLOYEE')
    if (!room) fail(2, 'ROOM')
    else if (!end && (!room.available || room.used + 1 + Number(family) > room.capacity))
      fail(room.available && room.used < room.capacity ? 5 : 2, 'CAPACITY')
    if (end && end < start) fail(4, 'ORDER')
    if (!end && reason) fail(6, 'NO_EXIT')
    if (
      person &&
      periods.get(person.id)?.some(([from, to]) => (!to || start < to) && (!end || from < end))
    )
      fail(1, 'OVERLAP')
    if (issues.size) continue
    const arrival = midnight(start),
      departure = midnight(end)
    remember(person.id, start, end)
    noteRoom(room.id, start, end, solo)
    if (!end) room.used += 1 + Number(family)
    stayMap.set(lower(id), { user_id: person.id, room_id: room.id, arrival, departure })
    addStays.push([id, person.id, room.id, Number(family), arrival, departure, reason || null, solo])
  }
  for (const {
    values: [id, stayId, tag, start, status, end],
    fail,
    issues,
  } of prepared.Keys) {
    const stay = stayMap.get(lower(stayId))
    const state = lower(status)
    if (keyIds.has(lower(id))) fail(0, 'DUPLICATE')
    if (!stay || (state === 'issued' && stay.departure)) fail(1, 'STAY')
    if (stay) {
      if (start < localDay(stay.arrival) || (stay.departure && start > localDay(stay.departure)))
        fail(3, 'KEY_PERIOD')
      if (state === 'issued' && activeKeys.has(tuple(stay.room_id, tag))) fail(2, 'KEY_EXISTS')
    }
    if (state === 'issued' ? !!end : !end) fail(5, 'KEY_END')
    if (end && end < start) fail(5, 'ORDER')
    if (issues.size) continue
    keyIds.add(lower(id))
    if (state === 'issued') activeKeys.add(tuple(stay.room_id, tag))
    addKeys.push([id, stay.user_id, stay.room_id, tag, midnight(start), midnight(end), state])
  }
  for (const {
    values: [id, rid, item, quantity, condition, updated],
    fail,
    issues,
  } of prepared.Inventory) {
    const room = roomMap.get(numberKey(rid))
    if (itemIds.has(lower(id))) fail(0, 'DUPLICATE')
    if (!room) fail(1, 'ROOM')
    else if (stock.has(tuple(room.id, item))) fail(2, 'ITEM_EXISTS')
    if (issues.size) continue
    itemIds.add(lower(id))
    stock.add(tuple(room.id, item))
    addStock.push([
      id,
      room.id,
      item,
      Number(quantity),
      lower(condition),
      midnight(updated) || new Date().toISOString().slice(0, 19).replace('T', ' '),
    ])
  }
  const result = { count, counts, errors, saved: false }
  if (!save || errors.length) return result
  const insert = (...args) => insertStatements(db, ...args)
  // D1 rolls back the entire batch on any failed constraint, including the audit entry.
  await db.batch([
    ...insert('rooms', 'id,village,building,number,category,capacity,available', addRooms),
    ...insert(
      'users',
      'id,username,name,emp,unit,dept,role,pass,salt,resident_type,position,name_km,name_en',
      addUsers,
    ),
    ...insert('staff_contacts', 'user_id,phone,emergency,expected_file', addContacts),
    ...insert('stays', 'id,user_id,room_id,family,arrival,departure,reason,private_use', addStays),
    ...insert('roomkeys', 'id,user_id,room_id,tag,issued,finished,state', addKeys),
    ...insert('inventory', 'id,room_id,item,qty,cond,updated', addStock),
    db
      .prepare("INSERT INTO audit(actor,action,ref,note) VALUES(?,'importData',?,?)")
      .bind(actor.id, String(count), JSON.stringify(counts)),
  ])
  return { ...result, saved: true }
}

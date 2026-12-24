import { test } from 'node:test'
import assert from 'node:assert/strict'
import { makeDB } from '../scripts/db.mjs'
import { sheets, sheetNames } from '../server/import-format.mjs'
import { handleImport } from '../server/import-data.mjs'
import { readUpload } from '../src/import-reader.js'
import worker from '../server/worker.mjs'
import { readFileSync } from 'node:fs'
const admin = { id: 'U-hr', role: 'admin' }
const row = (values, n = 6) => ({ row: n, values: values.map(String) })
const sample = () => Object.fromEntries(sheetNames.map((name) => [name, [row(sheets[name].example)]]))
const one = (db, sql) => db.sql.prepare(sql).get()
const n = (db, table) => one(db, 'SELECT COUNT(*) AS n FROM ' + table).n
test('Preview never writes. Confirm imports linked records once, with no login until reset', async () => {
  const db = makeDB(),
    rows = sample()
  const check = await handleImport(db, admin, rows)
  assert.deepEqual(check.errors, [])
  assert.equal(check.count, 5)
  assert.equal(check.saved, false)
  assert.equal(n(db, 'users'), 0)
  assert.equal(n(db, 'audit'), 0)
  const saved = await handleImport(db, admin, rows, true)
  assert.equal(saved.saved, true)
  const { used, capacity } = one(db, 'SELECT * FROM occupancy')
  assert.equal(used, 1)
  assert.equal(capacity, 3)
  const user = one(db, 'SELECT * FROM users')
  assert.equal(user.role, 'staff')
  assert.equal(user.pass, '!')
  assert.equal(user.username, 'sample.staff01')
  assert.equal(one(db, 'SELECT * FROM stays').arrival, '2026-11-30 17:00:00')
  assert.equal(one(db, 'SELECT * FROM roomkeys').user_id, user.id)
  assert.equal(one(db, 'SELECT * FROM inventory').item, 'កង្ហារជាប់ជញ្ជាំង')
  const repeat = await handleImport(db, admin, rows, true)
  assert.equal(repeat.saved, false)
  assert.ok(repeat.errors.find((e) => e.code === 'DUPLICATE'))
  assert.equal(n(db, 'audit'), 1)
})
test('Every import route checks authentication. Permissions and column count are enforced on the server', async () => {
  const db = makeDB(),
    rows = sample()
  for (const op of ['importCheck', 'importData']) {
    const res = await worker.fetch(
      new Request('https://test.example/api/' + op, {
        method: 'POST',
        headers: { 'X-Staff-App': '1', 'content-type': 'application/json' },
        body: JSON.stringify({ rows }),
      }),
      { DB: db },
    )
    assert.equal(res.status, 401)
  }
  for (const role of ['staff', 'tech', 'officer'])
    await assert.rejects(handleImport(db, { role }, rows, true), { status: 403 })
  await assert.rejects(
    handleImport(db, admin, { Employees: [row([...sheets.Employees.example, 'admin'])] }, true),
    { status: 400 },
  )
  await assert.rejects(handleImport(db, admin, { Passwords: [row(['ignored'])] }, true), {
    status: 400,
  })
  const result = await handleImport(
    db,
    { id: 'O', role: 'officer' },
    { Rooms: rows.Rooms, Inventory: rows.Inventory },
    true,
  )
  assert.equal(result.saved, true)
  assert.equal(n(db, 'users'), 0)
})
test('Any bad row prevents all writes. The preview explains the exact sheet, row and column', async () => {
  for (const [name, col, value, code, field = col, expectedSheet = name] of [
    ['Rooms', 2, '', 'REQUIRED'],
    ['Rooms', 2, '450', 'RANGE'],
    ['Rooms', 3, 'Public', 'CHOICE'],
    ['Rooms', 0, 'V88', 'VILLAGE'],
    ['Employees', 5, '', 'REQUIRED'],
    ['Employees', 6, 'Staff', 'CHOICE'],
    ['Employees', 6, 'Other', 'PRIVATE_ROLE', 7, 'Stays'],
    ['Employees', 1, '=B2', 'PLAIN'],
    ['Employees', 2, 'x', 'USERNAME'],
    ['Stays', 2, 'NOT-FOUND', 'ROOM'],
    ['Stays', 1, 'BAD-ID', 'EMPLOYEE'],
    ['Stays', 3, '2026-02-29', 'DATE'],
    ['Stays', 5, '3', 'CAPACITY'],
    ['Stays', 4, '2026-11-01', 'ORDER'],
    ['Keys', 4, 'Lost', 'KEY_END', 5],
    ['Keys', 3, '2026-11-30', 'KEY_PERIOD'],
    ['Keys', 1, 'UNKNOWN', 'STAY'],
    ['Inventory', 3, '0', 'RANGE'],
  ]) {
    const db = makeDB(),
      rows = sample()
    rows[name][0].values[col] = value
    const r = await handleImport(db, admin, rows, true)
    assert.equal(r.saved, false)
    assert.ok(
      r.errors.some(
        (e) => e.sheet === expectedSheet && e.field === field && e.row === 6 && e.code === code,
      ),
      JSON.stringify(r.errors),
    )
    assert.equal(n(db, 'rooms'), 0)
    assert.equal(n(db, 'audit'), 0)
  }
})
test('Duplicate checks are case insensitive. Existing references are accepted. Changed data is revalidated', async () => {
  const db = makeDB(),
    rows = sample()
  const duplicate = sample().Rooms[0]
  duplicate.row = 7
  duplicate.values[0] = 'V02'
  duplicate.values[1] = 'a-05'
  const r = await handleImport(db, admin, { Rooms: [...rows.Rooms, duplicate] }, true)
  assert.equal(r.saved, false)
  assert.ok(r.errors.some((e) => e.row === 7 && e.code === 'ROOM_EXISTS'))
  assert.equal((await handleImport(db, admin, rows)).errors.length, 0)
  assert.ok((await handleImport(db, admin, { Rooms: rows.Rooms }, true)).saved)
  assert.equal((await handleImport(db, admin, rows, true)).saved, false)
  assert.equal(n(db, 'users'), 0)
  delete rows.Rooms
  rows.Stays[0].values[2] = 'a-05'
  assert.ok((await handleImport(db, admin, rows, true)).saved)
  const next = { Stays: [row(['ST2', 'TEST-001', 'A-05', '2026-12-08', '', '0', '', 'Shared'])] }
  assert.ok((await handleImport(db, admin, next, true)).errors.some((e) => e.code === 'OVERLAP'))
})
test('A batch insert failure rolls back preceding sheets and audit changes', async () => {
  const db = makeDB()
  db.sql.exec(
    "CREATE TRIGGER reject_test BEFORE INSERT ON inventory BEGIN SELECT RAISE(ABORT,'TEST_FAIL'); END;",
  )
  await assert.rejects(handleImport(db, admin, sample(), true), /TEST_FAIL/)
  for (const table of ['users', 'rooms', 'roomkeys', 'stays', 'audit', 'inventory'])
    assert.equal(n(db, table), 0)
})
test('Closed historical stays and keys on an offline room do not consume current capacity', async () => {
  const db = makeDB(),
    rows = sample()
  db.sql.exec(readFileSync('server/migrations/001-historical-imports.sql', 'utf8'))
  rows.Rooms[0].values[3] = 'Offline'
  rows.Stays[0].values[4] = '2026-12-03'
  rows.Keys[0].values[4] = 'Returned'
  rows.Keys[0].values[5] = '2026-12-03'
  assert.equal((await handleImport(db, admin, rows, true)).saved, true)
  assert.equal(one(db, 'SELECT used FROM occupancy').used, 0)
  assert.equal(one(db, 'SELECT state FROM roomkeys').state, 'returned')
})
test('CSV reader handles UTF-8 Khmer, Excel BOM, quoted fields, optional columns, uppercase extensions and rejects wrong templates', async () => {
  const csv = (str) => readUpload(new File([str], 'employee.CSV'))
  const rows = await csv(
    '\ufeffUsername,Full name,Employee ID,Resident type,Position\r\nsample.staff,"ឈ្មោះ, សាកល្បង",0009,Female staff,Other\r\n\r\n',
  )
  assert.deepEqual(rows, {
    Employees: [
      row(
        ['0009', 'ឈ្មោះ, សាកល្បង', 'sample.staff', '', '', 'Female staff', 'Other', '', '', '', '', ''],
        2,
      ),
    ],
  })
  await assert.rejects(csv('username,password\nabc,xyz'), /HEADERS/)
  await assert.rejects(
    csv('Username,Full name,Employee ID,Resident type,Position\nabc,Name,id,Male staff,Other,extra'),
    /EXTRA/,
  )
  await assert.rejects(csv('Username,Full name,Employee ID,Resident type,Position\r\n'), /EMPTY/)
  await assert.rejects(
    csv('Username,Full name,Employee ID,Resident type,Position\n' + 'abc,Name,id\n'.repeat(2001)),
    /TOO_LARGE/,
  )
  await assert.rejects(readUpload(new File(['text'], 'name.xls')), /EXT/)
})
test('A 2000 row sheet works without per-row queries and enforces the import limit', async () => {
  const db = makeDB()
  const rows = {
    Rooms: Array.from({ length: 2000 }, (_, i) => row(['V03', 'R-' + i, 1, ''], i + 6)),
  }
  assert.equal((await handleImport(db, admin, rows, true)).saved, true)
  assert.equal(n(db, 'rooms'), 2000)
  rows.Rooms.push(row(sheets.Rooms.example, 2006))
  await assert.rejects(handleImport(db, admin, rows, true), { status: 413 })
})

test('Import accepts either language and all eligible positions, and blocks a private room in both directions', async () => {
  for (const position of [
    'Section Head',
    'Department Head',
    'Resort General Manager',
    'ប្រធានផ្នែក',
    'ប្រធាននាយកដ្ឋាន',
    'អ្នកគ្រប់គ្រងទូទៅរីស៊ត',
  ]) {
    const db = makeDB(),
      rows = sample()
    rows.Rooms[0].values[0] = 'PHUM KAMARKOR SAMNORNG'
    rows.Employees[0].values[6] = position
    assert.ok((await handleImport(db, admin, rows, true)).saved)
    assert.equal(one(db, 'SELECT * FROM occupancy').free, 0)
    assert.equal(one(db, 'SELECT * FROM occupancy').village, 'V06')
  }
  for (const reversed of [false, true]) {
    const db = makeDB(),
      rows = sample()
    rows.Employees.push(row(['EX2', 'Example', 'ex.2', '', '', 'Female staff', 'Other'], 7))
    rows.Stays.push(row(['ST2', 'EX2', 'A-05', '2026-12-02', '', '', '', 'Shared'], 7))
    if (reversed) rows.Stays.reverse()
    const result = await handleImport(db, admin, rows, true)
    assert.ok(result.errors.some((e) => e.code === 'PRIVATE_BUSY'))
    assert.equal(n(db, 'rooms'), 0)
  }
})
test('The database also rejects stale or conflicting private placements', async () => {
  const db = makeDB()
  await handleImport(db, admin, sample(), true)
  const room = one(db, 'select id from rooms').id
  db.sql.exec(
    "insert into users(id,name,emp,username,pass,salt,role) VALUES('two','B','2','second','!','!','admin')",
  )
  const add = db.sql.prepare(
    "INSERT INTO stays(id,user_id,room_id,arrival,private_use) VALUES('S2','two',?,'2026-12-23 00:00:00',?)",
  )
  assert.throws(() => add.run(room, 0), /PRIVATE_BUSY/)
  assert.throws(() => add.run(room, 1), /PRIVATE_ROLE/)
  assert.equal(n(db, 'stays'), 1)
})
test('Import keeps the zero, Khmer digits and the international prefix. Old headers remain supported', async () => {
  const db = makeDB()
  const values = [...sheets.Employees.example]
  values[9] = '០១០ ០០០ ០០១'
  const data = { Employees: [row(values)] }
  const broken = { Employees: [row([...values.slice(0, 10), '+855+22334', 'id.jpg'])] }
  const check = await handleImport(db, admin, broken, true)
  assert.equal(check.errors[0].code, 'PHONE')
  assert.equal(n(db, 'staff_contacts'), 0)
  assert.equal((await handleImport(db, admin, data, true)).saved, true)
  const rec = one(db, 'SELECT * FROM staff_contacts')
  assert.equal(rec.phone, '010000001')
  assert.equal(rec.emergency, '+85510000002')
  assert.equal(rec.expected_file, 'TEST-001.jpg')
  const old = values.slice(0, 9)
  old[0] = 'another'
  old[2] = 'user2'
  assert.equal((await handleImport(db, admin, { Employees: [row(old)] }, true)).saved, true)
})

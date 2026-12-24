import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { positions, codeFor, canLiveAlone } from '../server/housing.mjs'
import { roomChoice } from '../server/allocation.mjs'
import { makeDB } from '../scripts/db.mjs'
import { handleImport } from '../server/import-data.mjs'

test('The eight position choices are bilingual, work in imports and never grant an HR account', async () => {
  assert.equal(Object.keys(positions).length, 8)
  const db = makeDB()
  const rows = []
  for (const [key, pair] of Object.entries(positions)) {
    for (const label of pair) {
      const n = rows.length + 1
      assert.equal(codeFor(positions, label), key)
      assert.equal(canLiveAlone(key), ['department_head', 'hr_admin_head', 'resort_gm'].includes(key))
      rows.push({
        row: n + 5,
        values: ['T' + n, 'Example ' + n, 'test.' + n, '', '', 'Other', label, '', '', '', '', ''],
      })
    }
  }
  const result = await handleImport(db, { id: 'U-hr', role: 'admin' }, { Employees: rows }, true)
  assert.deepEqual(result.errors, [])
  assert.ok(result.saved)
  const users = db.sql.prepare('SELECT role,position FROM users ORDER BY rowid').all()
  assert.ok(users.every((x) => x.role === 'staff'))
  assert.deepEqual(
    users.map((x) => x.position),
    Object.keys(positions).flatMap((k) => [k, k]),
  )
})

test('Migration keeps prior accounts and private stays and maps the four old labels', () => {
  const db = new DatabaseSync(':memory:')
  const schema = readFileSync(new URL('../server/schema.sql', import.meta.url), 'utf8')
  const old = schema
    .replace(
      /position TEXT NOT NULL DEFAULT 'general' CHECK\(position IN \([^)]+\)\)/,
      "position TEXT NOT NULL DEFAULT 'other' CHECK(position IN ('other','section_head','department_head','resort_gm'))",
    )
    .replaceAll(
      "'department_head','hr_admin_head','resort_gm'",
      "'section_head','department_head','resort_gm'",
    )
  db.exec(old)
  for (const key of ['section_head', 'department_head', 'resort_gm', 'other']) {
    db.prepare(
      "INSERT INTO users(id,emp,username,name,role,salt,pass,position) VALUES(?,?,?,?,'staff','s','p',?)",
    ).run(key, key, key, key, key)
  }
  db.exec(
    "INSERT INTO rooms(id,village,number,building,category,capacity) VALUES('room','V01','SS18','','shared',3);INSERT INTO stays(id,user_id,room_id,arrival,private_use) VALUES('stay','section_head','room','2026-12-01 00:00:00',1);",
  )
  db.exec(readFileSync(new URL('../server/migrations/005-position-list.sql', import.meta.url), 'utf8'))
  const values = db.prepare('SELECT id,previous_position,position FROM users ORDER BY rowid').all()
  assert.deepEqual(
    values.map((x) => x.position),
    ['department_head', 'department_head', 'resort_gm', 'general'],
  )
  assert.ok(values.every((x) => x.previous_position === x.id))
  assert.equal(db.prepare('SELECT free FROM occupancy').get().free, 0)
  db.exec("UPDATE users SET position='hr_admin_head' WHERE id='section_head'")
  assert.throws(
    () => db.exec("UPDATE users SET position='hr_staff' WHERE id='section_head'"),
    /PRIVATE_ACTIVE/,
  )
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), [])
  db.close()
})

test('Project free places after a whole household and filter unavailable, full and reserved rooms', () => {
  const room = {
    id: 'R1',
    village: 'V01',
    number: 'SS18',
    capacity: 4,
    available: 1,
    used: 2,
    free: 2,
    private_use: 0,
  }
  const pick = (changes = {}, fields = {}) =>
    roomChoice({ ...room, ...changes }, { village: 'V01', ...fields })
  assert.equal(pick().remaining, 1)
  assert.equal(pick({}, { family: '1' }).remaining, 0)
  assert.equal(pick({}, { family: 1 }).usedAfter, 4)
  assert.equal(pick({}, { family: 2 }), null)
  assert.equal(pick({ available: 0 }), null)
  assert.equal(pick({ free: 0, used: 4 }), null)
  assert.equal(pick({ private_use: 1 }), null)
  assert.equal(pick({}, { currentRoom: 'R1' }), null)
  assert.equal(pick({}, { village: 'V02' }), null)
  assert.equal(pick({}, { privateUse: true }), null)
  assert.equal(pick({ used: 0, free: 4 }, { privateUse: true }).remaining, 0)
})

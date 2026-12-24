import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import vm from 'node:vm'
import worker from '../server/worker.mjs'
import { credential } from '../server/password.mjs'
import { seed, makeDB } from '../scripts/db.mjs'
const token = () => randomBytes(32).toString('hex')
const origin = 'https://test.example'
const jpeg =
  'data:image/jpeg;base64,' +
  Buffer.from([255, 216, ...Array(120).fill(0), 255, 217]).toString('base64')
async function fixture() {
  const DB = makeDB()
  const env = { DB, PEPPER: token(), PUBLIC_BASE: origin, SHEET_ID: 'test', FOLDER_ID: 'photos' }
  const pass = token()
  await seed(DB, env.PEPPER, 'manager', pass)
  function client() {
    let cookie = ''
    return async function call(op, data, status = 200, extra = {}) {
      const req = new Request(origin + '/api/' + op, {
        method: data ? 'POST' : 'GET',
        headers: {
          cookie,
          origin,
          'Content-Type': 'application/json',
          'X-Staff-App': '1',
          ...extra,
        },
        body: data ? JSON.stringify(data) : undefined,
      })
      const res = await worker.fetch(req, env)
      if (res.headers.has('set-cookie')) {
        const set = res.headers.get('set-cookie')
        for (const word of ['Secure', 'HttpOnly', 'SameSite=Strict', '__Host-staff'])
          assert.ok(set.includes(word))
        cookie = set.split(';')[0]
      }
      const body = res.headers.get('content-type').includes('image/')
        ? await res.arrayBuffer()
        : await res.json()
      assert.equal(res.status, status, op + ' ' + (body.error || res.status))
      return body
    }
  }
  const manager = client()
  const proof = await credential('manager', pass)
  await manager('login', { username: 'manager', proof })
  const invite = async (role, tag, position = 'other', resident_type = 'other') => {
    const login = 'account.' + tag
    const proof = token()
    await manager('user', {
      role,
      position,
      resident_type,
      username: login,
      name: 'Test ' + tag,
      emp: tag,
      proof,
    })
    const c = client()
    await c('login', { username: login, proof })
    const temp = await c('state')
    assert.equal(temp.reset, true)
    assert.equal(temp.rooms, undefined)
    await c('request', { type: 'checkin' }, 403)
    const next = token()
    await c('password', { old: proof, proof: next })
    await c('state', null, 401)
    await c('login', { username: login, proof: next })
    return { id: temp.me.id, call: c }
  }
  return { DB, env, client, manager, proof, invite }
}
test('Credentials, revocation, cross-origin protection, rate limit and account scope', async () => {
  const { manager, proof, client, invite } = await fixture()
  const guest = client()
  await guest('state', null, 401)
  await guest('login', { username: 'manager', proof }, 403, { origin: 'https://other.example' })
  const personal = await invite('staff', 'S1')
  const state = await personal.call('state')
  assert.equal(state.users.length, 1)
  assert.equal(state.users[0].pass, undefined)
  assert.equal(state.sync, null)
  await personal.call('report', {}, 403)
  await guest('workbook/Staff_Accommodation_Import_Template.xlsx', null, 401)
  await personal.call('workbook/Staff_Accommodation_Import_Template.xlsx', null, 403)
  await personal.call('connect', {}, 403)
  await personal.call('room', {}, 403)
  await manager('access', { id: personal.id, active: 0 })
  await personal.call('state', null, 401)
  await manager('logout', {})
  await manager('state', null, 401)
  for (let i = 0; i < 10; i++) await guest('login', { username: 'ghost', proof: token() }, 401)
  await guest('login', { username: 'ghost', proof: token() }, 429)
})
test('Two-step check-in, capacity, key control, transfer and check-out are atomic', async () => {
  const { manager: m, invite } = await fixture()
  const user = await invite('staff', 'A'),
    user2 = await invite('staff', 'B'),
    off = await invite('officer', 'HR')
  const room = {
    village: 'V01',
    number: 'A1',
    capacity: 2,
    category: 'shared',
    available: 1,
  }
  await m('room', room)
  await m('room', { ...room, number: 'A2' })
  const [a, b] = (await m('state')).rooms
  const decision = (r, action, extra = {}) => ({ id: r.id, version: r.version, action, ...extra })
  async function checked(u, type, target) {
    await u.call('request', { type, family: 1, target })
    let r = (await m('state')).requests.find((x) => x.user_id === u.id && x.state === 'pending')
    await u.call('decision', decision(r, 'review'), 403)
    await off.call('decision', decision(r, 'review'))
    await off.call('decision', decision({ ...r, version: 2 }, 'approve', { target }), 403)
    return { ...r, version: 2 }
  }
  let r = await checked(user, 'checkin')
  await m('decision', decision(r, 'approve', { target: a.id }))
  await m('decision', decision(r, 'approve', { target: b.id }), 409)
  assert.equal((await m('state')).rooms[0].used, 2)
  r = await checked(user2, 'checkin')
  assert.equal((await m('decision', decision(r, 'approve', { target: a.id }), 409)).error, 'FULL')
  assert.equal((await m('state')).stays.length, 1)
  await m('decision', decision(r, 'reject', { notes: 'Full' }))
  await m('key', { user_id: user.id, tag: 'A1' })
  r = await checked(user, 'transfer', b.id)
  assert.equal(
    (await m('decision', decision(r, 'approve', { target: b.id }), 409)).error,
    'KEY_PENDING',
  )
  await m('key', { id: (await m('state')).keys[0].id, state: 'returned' })
  await m('decision', decision(r, 'approve', { target: b.id }))
  assert.deepEqual(
    (await m('state')).rooms.map((x) => x.used),
    [0, 2],
  )
  r = await checked(user, 'checkout')
  await m('decision', decision(r, 'approve'))
  assert.deepEqual(
    (await m('state')).rooms.map((x) => x.used),
    [0, 0],
  )
  assert.equal((await user2.call('state')).stays.length, 0)
})
test('Maintenance assignment, private images, reopen, reports, Google export and revocation', async () => {
  const { manager: m, invite, client, env } = await fixture()
  env.PREVIEW = '1'
  const officer = await invite('officer', 'inspector'),
    chief = await invite('lead', 'chief')
  const a = await invite('staff', 'A'),
    b = await invite('staff', 'B'),
    tech = await invite('tech', 'T')
  await m('room', {
    village: 'V02',
    number: 'B01',
    category: 'shared',
    capacity: 2,
    available: 1,
  })
  const room = (await m('state')).rooms[0].id
  await m('inventory', { room_id: room, item: 'Fan', qty: 1, cond: 'damaged' })
  await m('request', { type: 'checkin', user_id: a.id, target: room })
  let id = (await m('state')).requests[0].id
  await m('decision', { id, version: 1, action: 'review' })
  await m('decision', { id, version: 2, action: 'approve', target: room })
  const request = {
    type: 'repair',
    item: 'fan',
    detail: 'កង្ហារឈប់ដំណើរការ',
    key: 'test-key-repair-001',
  }
  await a.call('request', { ...request, item: 'unknown', photo: jpeg }, 400)
  await a.call('request', request, 400)
  await a.call('request', { ...request, photo: jpeg })
  let state = await a.call('state')
  const pid = state.photos[0].id
  id = state.photos[0].req
  await b.call('photo/' + pid, null, 403)
  await a.call('photo/' + pid)
  await tech.call('photo/' + pid, null, 403)
  assert.equal((await a.call('request', { ...request, photo: jpeg })).id, id)
  assert.equal((await chief.call('state')).directory, undefined)
  assert.equal((await chief.call('state')).requests.length, 0)
  await chief.call('photo/' + pid, null, 403)
  await m('decision', { id, version: 1, action: 'review' }, 403)
  await officer.call('decision', { id, version: 1, action: 'review', notes: 'Inspected' })
  await chief.call('decision', { id, version: 2, action: 'assign', tech: tech.id }, 403)
  await officer.call('decision', { id, version: 2, action: 'approve' }, 403)
  await m('decision', { id, version: 2, action: 'approve', tech: tech.id })
  assert.equal((await chief.call('state')).requests[0].tech, null)
  const assign = { id, version: 3, action: 'assign', tech: tech.id, deadline: '2099-01-01' }
  await m('decision', assign, 403)
  await chief.call('decision', assign)
  await chief.call('decision', assign, 409)
  await tech.call('photo/' + pid)
  await tech.call('decision', { id, version: 4, action: 'accept' })
  const complete = { id, version: 5, action: 'complete', notes: 'បានជួសជុល' }
  await chief.call('decision', { ...complete, photo: jpeg }, 403)
  await tech.call('decision', complete, 400)
  await tech.call('decision', { ...complete, photo: jpeg })
  await tech.call('decision', { ...complete, photo: jpeg }, 409)
  const hrState = await m('state')
  const job = hrState.jobs.find((j) => j.req === id && j.version === 6)
  assert.equal(job.status, 'preview')
  const card = (await m('alertPreview', { id, job: job.id })).card
  assert.ok(card.before && card.after && card.complete)
  await tech.call('alertPreview', { id }, 403)
  const reminder = { id, version: 6, reason: 'Internal only', key: 'reminder-trial-002' }
  await a.call('remind', reminder, 403)
  await officer.call('remind', { ...reminder, version: 5 }, 409)
  await officer.call('remind', reminder)
  await officer.call('remind', reminder)
  const messages = (await m('state')).jobs.filter((j) => j.req === id && j.kind === 'manual')
  assert.equal(messages.length, 1)
  assert.ok(
    !(await m('alertPreview', { id, job: messages[0].id })).card.caption.includes('Internal only'),
  )
  assert.equal((await tech.call('state')).jobs.length, 0)
  await a.call('decision', { id, version: 6, action: 'reopen', notes: 'Not yet' })
  await tech.call(
    'decision',
    { id, version: 7, action: 'complete', notes: 'Replaced', photo: jpeg },
    403,
  )
  await officer.call('decision', { id, version: 7, action: 'review' })
  await m('decision', { id, version: 8, action: 'approve' })
  await chief.call('decision', { ...assign, version: 9 })
  await tech.call('decision', { id, version: 10, action: 'accept' })
  await tech.call('decision', { ...complete, version: 11, photo: jpeg })
  await a.call('decision', { id, version: 12, action: 'close' })
  const exports = await m('repairReport', {})
  assert.equal(exports.tabs['Repair History'].length, 13)
  assert.equal(exports.tabs['Repair Requests'][0].at(-1), 2)
  assert.equal((await m('alertPreview', { id, job: job.id })).card.after, card.after)
  for (const [k, rows] of Object.entries(exports.tabs))
    for (const row of rows) assert.equal(row.length, exports.headers[k].length)
  await tech.call('repairReport', {}, 403)
  new vm.Script((await m('repairAddon', {})).script)
  const exp = await m('report', {})
  assert.deepEqual(exp.summary, [1, 1, 1, 0])
  assert.equal(exp.tabs.Photos.length, 3)
  for (let [key, tab] of Object.entries(exp.tabs))
    for (const row of tab) assert.equal(row.length, exp.headers[key].length, key)
  assert.ok(!JSON.stringify(exp).includes('"pass"'))
  const { script } = await m('connect', {})
  new vm.Script(script)
  const key = script.match(/const KEY = '([^']+)'/)[1],
    headers = { Authorization: 'Bearer ' + key }
  const svc = client()
  await svc('sync', null, 403)
  await svc('sync/repairs', null, 403)
  const repairs = await svc('sync/repairs', null, 200, headers)
  assert.deepEqual(repairs.tabs, exports.tabs)
  await svc('sync/repairs/ok', {}, 200, headers)
  assert.ok((await m('state')).sync.repairsTime)
  const gs = await svc('sync', null, 200, headers)
  assert.deepEqual(gs.summary, exp.summary)
  assert.equal(gs.headers.Rooms[2], 'Building')
  assert.equal(gs.tabs.Rooms[0][2], '')
  assert.equal(gs.tabs.Rooms[0][3], 'B01')
  for (const [key, tab] of Object.entries(gs.tabs))
    for (const row of tab) assert.equal(row.length, gs.headers[key].length)
  await svc('sync/photo/' + pid, null, 200, headers)
  await svc('sync/ok', {}, 200, headers)
  assert.ok((await m('state')).sync.time)
  await m('disconnect', {})
  await svc('sync', null, 403, headers)
  await svc('sync/repairs', null, 403, headers)
  const replacement = await a.call('request', {
    type: 'replace',
    item: 'ថ្មី',
    detail: 'ស្នើប្ដូរសម្ភារៈ',
    photo: jpeg,
  })
  const item = { id: replacement.id }
  await officer.call('decision', { ...item, version: 1, action: 'review' })
  await m('decision', { ...item, version: 2, action: 'approve', tech: tech.id })
  await tech.call('decision', { ...item, version: 3, action: 'accept' })
  await tech.call('decision', {
    ...item,
    version: 4,
    action: 'complete',
    photo: jpeg,
    notes: 'រួចរាល់',
  })
  const closed = await a.call('decision', { ...item, version: 5, action: 'close' })
  assert.equal(closed.state, 'closed')
})

test('Six villages, unique room numbers, separate HR permissions and optional private occupancy', async () => {
  const { manager: m, invite } = await fixture()
  const names = (await m('state')).villages
  assert.deepEqual(
    names.map((v) => [v.km, v.en]),
    [
      ['ភូមិស្រស់ស្រាយ រំហើយ', 'PHUM SRORSH SRAY ROMHAEY'],
      ['ភូមិសុខសាន្ត លម្ហែ', 'PHUM SOK SAN LOMHAE'],
      ['ភូមិសប្បាយ', 'PHUM SAB BAY'],
      ['ដំណាក់លម្ហែ', 'DAMNARK LOMHAE'],
      ['ដំណាក់រោងជាងឈើ', 'DAMNARK CHEANG CHHEU'],
      ['ភូមិកម្មករសំណង់', 'PHUM KAMARKOR SAMNORNG'],
    ],
  )
  const one = { village: 'V02', number: 'B01', capacity: 4, available: 1 }
  await m('room', one)
  for (const number of ['B01', ' b01 ', 'B០១'])
    assert.equal((await m('room', { ...one, village: 'V03', number }, 409)).error, 'ROOM_EXISTS')
  await m('room', { ...one, village: 'ghost', number: 'B99' }, 400)
  await m('room', { ...one, village: names[2].en, number: 'B02' })
  await m('village', { ...names[1], active: 0 }, 409)
  const [a, b] = (await m('state')).rooms
  const head = await invite('staff', 'S', 'section_head', 'management')
  const assistant = await invite('officer', 'O', 'other', 'management')
  const worker = await invite('staff', 'T', 'other', 'construction')
  await assistant.call(
    'residentProfile',
    { id: assistant.id, position: 'resort_gm', resident_type: 'male' },
    403,
  )
  await assistant.call('village', { ...names[3], active: 0 }, 403)
  await m('request', { type: 'checkin', user_id: assistant.id, target: a.id, private_use: 1 }, 400)
  await m(
    'request',
    { type: 'checkin', user_id: head.id, target: a.id, private_use: 1, family: 1 },
    400,
  )
  const allocate = async (person, type, room, private_use = 0) => {
    await m('request', { type, user_id: person.id, target: room?.id, private_use })
    const r = (await m('state')).requests.find(
      (v) => v.state === 'pending' && v.user_id === person.id,
    )
    await m('decision', { id: r.id, version: 1, action: 'review' })
    await m('decision', { id: r.id, version: 2, action: 'approve' })
  }
  await allocate(head, 'checkin', a, 1)
  assert.deepEqual(
    (await m('state')).rooms.map((r) => [r.used, r.free, r.private_use]),
    [
      [1, 0, 1],
      [0, 4, 0],
    ],
  )
  await m('request', { type: 'checkin', target: a.id, user_id: worker.id }, 409)
  await m('residentProfile', { id: head.id, position: 'other', resident_type: 'male' }, 409)
  await allocate(head, 'transfer', b, 1)
  assert.deepEqual(
    (await m('state')).rooms.map((r) => r.free),
    [4, 0],
  )
  const report = await m('report', { village: 'V03', language: 'en' })
  assert.equal(report.tabs.Rooms.length, 1)
  assert.equal(report.tabs.Rooms[0][1], 'PHUM SAB BAY')
  assert.deepEqual(report.tabs.Residents[0].slice(-3), [
    'Management',
    'Section or Department Head',
    'Private',
  ])
  assert.equal(report.tabs.Villages[0][7], 3)
  await allocate(head, 'checkout')
  await allocate(worker, 'checkin', a)
  await m('request', { type: 'checkin', target: a.id, user_id: head.id, private_use: 1 }, 409)
  await allocate(head, 'checkin', a)
  assert.deepEqual(
    (await m('state')).rooms.map((r) => r.free),
    [2, 4],
  )
  assert.deepEqual(
    (await m('report', { village: 'V02', language: 'km' })).tabs.Residents.map((r) =>
      r.at(-3),
    ).sort(),
    ['កម្មករសំណង់', 'ថ្នាក់គ្រប់គ្រង'].sort(),
  )
  await m('village', { km: 'ភូមិសាកល្បង', en: 'TEST VILLAGE', active: 1 })
  const v = (await m('state')).villages.at(-1)
  assert.equal(v.id, 'V07')
  await m('village', { ...v, en: 'CHANGED', active: 0 })
  await m('room', { ...one, number: 'C07', village: v.id }, 400)
})
test('Direct HR operations preserve history, reject double booking and enforce room rules', async () => {
  const { DB, manager, invite } = await fixture()
  const { call: hr, id: officer } = await invite('officer', 'off1')
  const { call: staff } = await invite('staff', 'test1')
  for (const [village, number, capacity] of [
    ['V01', 'SS22', 2],
    ['V02', 'LH01', 3],
    ['V01', 'SS17', 1],
  ]) {
    await hr('room', { number, village, capacity, available: 1 })
  }
  const room = (n) => DB.sql.prepare('select id from rooms where number=?').get(n).id
  const person = (emp, position = 'other') => ({
    emp,
    name_km: 'ឈ្មោះ ' + emp,
    name_en: 'Demo ' + emp,
    resident_type: 'other',
    position,
  })
  const add = {
    type: 'checkin',
    target: room('SS22'),
    kind: 'couple',
    people: [person('P1'), person('P2')],
  }
  await staff('placement', add, 403)
  await hr('placement', { ...add, people: [person('P1')] }, 400)
  await hr('placement', add)
  const state = await hr('state')
  const p = state.users.find((u) => u.emp === 'P1')
  assert.equal(p.name_en, 'Demo P1')
  assert.equal(p.name_km, 'ឈ្មោះ P1')
  assert.equal(state.rooms.find((r) => r.number === 'SS22').kind, 'couple')
  assert.equal(state.rooms.find((r) => r.number === 'SS22').free, 0)
  assert.equal(state.requests.find((r) => r.user_id === p.id).actor, officer)
  const s = state.stays.find((s) => s.user_id === p.id)
  await hr('placement', { ...add, people: [person('P3')] }, 409)
  await hr(
    'placement',
    { ...add, kind: 'shared', target: room('LH01'), people: [{ id: p.id }] },
    409,
  )
  const move = { type: 'transfer', stay_id: s.id, target: room('LH01'), detail: 'Team change' }
  await hr('key', { user_id: p.id, tag: 'SS22-1' })
  await hr('placement', move, 409)
  assert.equal((await hr('state')).stays.find((r) => r.id === s.id).departure, null)
  await hr('key', { id: (await hr('state')).keys[0].id, state: 'returned' })
  await hr('placement', move)
  await hr('placement', move, 409)
  const transfer = await manager('state')
  assert.equal(transfer.rooms.find((r) => r.number === 'SS22').kind, null)
  assert.equal(transfer.rooms.find((r) => r.number === 'LH01').free, 2)
  const dest = transfer.stays.find((r) => r.user_id === p.id && !r.departure)
  await manager('placement', { type: 'checkout', detail: 'End of stay', stay_id: dest.id })
  const end = await hr('state')
  assert.equal(end.stays.filter((r) => r.user_id === p.id && r.departure).length, 2)
  assert.equal(end.requests.filter((r) => r.user_id === p.id).length, 3)
  await hr(
    'placement',
    { ...add, kind: 'private', target: room('LH01'), people: [person('P3')] },
    409,
  )
  await hr('placement', {
    ...add,
    kind: 'private',
    target: room('LH01'),
    people: [person('P3', 'department_head')],
  })
  assert.equal((await hr('state')).rooms.find((r) => r.number === 'LH01').free, 0)
  await hr('placement', { ...add, kind: 'shared', target: room('SS17'), people: [person('P4')] })
  await hr(
    'placement',
    { ...add, kind: 'shared', target: room('SS17'), people: [person('P5')] },
    409,
  )
  assert.ok(!(await hr('state')).users.find((u) => u.emp === 'P5'))
  assert.ok(!(await staff('state')).users.find((u) => u.emp === 'P1'))
})
test('Cleaning plans, actuals, private evidence, corrections and scoped Google export', async () => {
  const { manager, client, invite } = await fixture()
  const { call: hr } = await invite('officer', 'oh')
  const { call: staff } = await invite('staff', 'eh')
  const plan = { village: 'V03', planned: '2025-11-30', task: 'សម្អាតទីធ្លា', expected: 9 }
  await staff('cleanPlan', plan, 403)
  await hr('cleanPlan', { ...plan, planned: '2025-11-31' }, 400)
  const { ref: id } = await hr('cleanPlan', plan)
  const b = {
    id,
    version: 1,
    actual: '2025-12-01',
    completed: 'Done',
    participants: 7,
    notes: 'One bag',
    photos: [jpeg, jpeg],
  }
  await hr('cleanActual', { ...b, actual: '2099-01-01' }, 400)
  await hr('cleanActual', b)
  await hr('cleanActual', b, 409)
  await hr('cleanActual', { ...b, version: 2, photos: [], participants: 8 })
  const data = await manager('state')
  assert.equal(data.cleaning[0].participants, 8)
  assert.equal(data.cleaning[0].expected, 9)
  assert.equal(data.revisions.length, 2)
  assert.equal(data.cleanPhotos.length, 2)
  assert.equal((await staff('state')).cleaning.length, 0)
  const pid = data.cleanPhotos[0].id
  await staff('cleanPhoto/' + pid, null, 403)
  await hr('cleanPhoto/' + pid)
  await hr('cleanConnect', {}, 403)
  const { script } = await manager('cleanConnect', {})
  new vm.Script(script)
  const key = script.match(/const KEY = '([^']+)'/)[1]
  const hdr = { Authorization: 'Bearer ' + key }
  const agent = client()
  await agent('cleanSync', null, 403)
  await agent('sync', null, 403, hdr)
  const info = await agent('cleanSync', null, 200, hdr)
  assert.equal(info.rows.length, 1)
  assert.equal(info.headers.length, info.rows[0].length)
  assert.deepEqual(info.rows[0].slice(10, 13), [-1, 1, 'late'])
  await agent('cleanSync/photo/' + pid, null, 200, hdr)
  await agent(
    'cleanSync/ok',
    { sheet: 'example-sheet', folder: 'example-folder', links: [[pid, 'file-example-001']] },
    200,
    hdr,
  )
  assert.match(
    (await hr('state')).cleanPhotos.find((p) => p.id === pid).drive_url,
    /file-example-001/,
  )
  await manager('cleanDisconnect', {})
  await agent('cleanSync', null, 403, hdr)
})
test('Household privacy, photo updates, transfer, late photos and checkout with a private Drive feed', async () => {
  const { manager, env, invite, client } = await fixture()
  Object.assign(env, {
    DOC_FOLDER: 'folder_root_example',
    EMPLOYEE_FOLDER: 'folder_employee_example',
    FAMILY_FOLDER: 'folder_family_example',
    ARCHIVE_FOLDER: 'folder_archive_example',
    PROFILE_SHEET: 'sheet_profile_example',
  })
  const hr = (await invite('officer', 'hroff')).call
  const person = await invite('staff', 'ems')
  const tech = (await invite('tech', 'worker')).call
  const guest = client()
  for (const [number, village] of [
    ['SS14', 'V01'],
    ['LH10', 'V02'],
  ])
    await hr('room', { number, village, capacity: 2, available: 1 })
  const rooms = (await hr('state')).rooms
  const target = rooms.find((r) => r.number === 'SS14').id
  const destination = rooms.find((r) => r.number === 'LH10').id
  const profile = { phone: '០១២ ៣៤៥ ៦៧៨', emergency: '+855 10 000 001' }
  const family = {
    phone: '012300002',
    name_km: 'សាកល្បង',
    name_en: 'Test spouse',
    relation: 'wife',
    image: jpeg,
  }
  const add = {
    type: 'checkin',
    kind: 'couple',
    family: 1,
    people: [{ id: person.id, profile }],
    members: [family],
    target,
  }
  await hr('placement', { ...add, members: [] }, 400)
  await hr('placement', { ...add, members: [{ ...family, phone: '=1+2' }] }, 400)
  await hr('placement', { ...add, members: [{ ...family, name_km: '', name_en: '' }] }, 400)
  assert.equal((await manager('state')).stays.length, 0)
  await hr('placement', add)
  const first = await manager('state')
  assert.equal(first.rooms.find((r) => r.id === target).free, 0)
  assert.equal(first.directory.pictures.length, 1)
  assert.equal(first.directory.contacts[0].phone, '012345678')
  assert.equal(first.directory.contacts[0].emergency, '+85510000001')
  const id = first.stays[0].id
  const spouse = first.directory.pictures[0].id
  const edit = { uid: person.id, stay_id: id, slot: 0, image: jpeg, ...profile }
  for (const user of [person.call, tech]) {
    const data = await user('state')
    assert.equal(data.directory, undefined)
    assert.doesNotMatch(JSON.stringify(data), /012345678|012300002|Test spouse|85510000001|PP-/)
    await user('portrait/' + spouse, null, 403)
    await user('residentEdit', edit, 403)
    await user('bulkPortrait', edit, 403)
    await user('profileConnect', {}, 403)
  }
  await guest('portrait/' + spouse, null, 401)
  assert.equal((await hr('portrait/' + spouse)).byteLength, 124)
  await hr('residentEdit', edit)
  await hr('bulkPortrait', edit, 409)
  await hr('residentEdit', { ...edit, slot: 2 }, 409)
  await manager('residentEdit', edit)
  await hr('profileConnect', {}, 403)
  const { script } = await manager('profileConnect', {})
  new vm.Script(script)
  const hdr = { Authorization: 'Bearer ' + script.match(/const KEY = '([^']+)'/)[1] }
  await guest('cleanSync', null, 403, hdr)
  await guest('sync', null, 403, hdr)
  await guest('profileSync', null, 403)
  await guest('profileSync/photo/' + spouse, null, 200, hdr)
  const initialFeed = await guest('profileSync', null, 200, hdr)
  assert.equal(initialFeed.active.length, 2)
  assert.equal(initialFeed.archive.length, 1)
  assert.equal(initialFeed.active[0].cells.length + 2, initialFeed.headers.length)
  assert.equal(initialFeed.active[1].cells[2], family.name_en)
  assert.equal(initialFeed.active[1].folder, 'family')
  await guest(
    'profileSync/ok',
    { sheet: env.PROFILE_SHEET, links: [[spouse, 'drive-private-id1']] },
    200,
    hdr,
  )
  const move = {
    type: 'transfer',
    stay_id: id,
    target: destination,
    kind: 'couple',
    detail: 'Reassignment',
  }
  await hr('key', { user_id: person.id, tag: 'SS14-Key' })
  await hr('placement', move, 409)
  assert.equal((await hr('state')).directory.pictures.filter((p) => !p.archived).length, 2)
  await hr('key', { id: (await hr('state')).keys[0].id, state: 'returned' })
  await hr('placement', move)
  const state = await hr('state')
  const moved = state.stays.find((s) => !s.departure)
  assert.equal(state.directory.members.length, 2)
  assert.equal(state.directory.members.find((m) => m.stay_id === moved.id).name_en, family.name_en)
  assert.equal(state.directory.pictures.find((p) => p.id === spouse).stay_id, moved.id)
  await hr('residentEdit', edit, 409)
  await person.call('placement', { type: 'checkout', stay_id: moved.id, detail: 'Leaving' }, 403)
  await hr('placement', { type: 'checkout', stay_id: moved.id, detail: 'Leaving' })
  const final = await hr('state')
  assert.equal(final.stays.filter((s) => !s.departure).length, 0)
  assert.ok(final.directory.pictures.every((p) => p.archived))
  assert.equal(final.rooms.find((r) => r.id === destination).free, 2)
  const feed = await guest('profileSync', null, 200, hdr)
  assert.equal(feed.active.length, 0)
  assert.equal(feed.archive.length, 3)
  assert.equal(feed.archive.find((m) => m.photo === spouse).file, 'drive-private-id1')
  assert.equal(feed.archive.find((m) => m.photo === spouse).cells[7], 'LH10')
  await hr('portrait/' + spouse)
  await person.call('portrait/' + spouse, null, 403)
  await manager('profileDisconnect', {})
  await guest('profileSync', null, 403, hdr)
  await hr('bulkPortrait', { uid: person.id, image: jpeg })
  await hr('placement', { type: 'checkin', target, people: [{ id: person.id, profile }] })
  const again = await hr('state')
  const live = again.directory.pictures.filter((p) => !p.archived)
  assert.equal(live.length, 1)
  assert.equal(live[0].stay_id, again.stays.find((s) => !s.departure).id)
})
test('Approval lists current village vacancies for HR only. It rejects mismatched or outdated choices.', async () => {
  const { manager, invite } = await fixture()
  const applicant = await invite('staff', 'applicant')
  const blocked = await invite('staff', 'other-resident')
  const hr = (await invite('officer', 'off-rooms')).call
  for (const [village, number, available] of [
    ['V01', 'SS18', 1],
    ['V01', 'SS19', 0],
    ['V02', 'LH01', 1],
    ['V01', 'SS21', 1],
  ]) {
    await manager('room', { village, number, available, capacity: 2 })
  }
  const available = async () => (await hr('villageRooms', { village: 'V01' })).rooms
  await applicant.call('villageRooms', { village: 'V01' }, 403)
  assert.deepEqual(
    (await available()).map((r) => r.number),
    ['SS18', 'SS21'],
  )
  const before = await available()
  await applicant.call('request', { type: 'checkin', family: 1 })
  const r = (await manager('state')).requests[0]
  await hr('decision', { action: 'review', version: r.version, id: r.id })
  const agree = {
    action: 'approve',
    version: r.version + 1,
    id: r.id,
    target: before[0].id,
    villageFilter: 'V02',
  }
  assert.equal((await manager('decision', agree, 409)).error, 'VILLAGE')
  await hr('placement', { type: 'checkin', target: before[0].id, people: [{ id: blocked.id }] })
  agree.villageFilter = 'V01'
  assert.equal((await manager('decision', agree, 409)).error, 'FULL')
  assert.equal((await applicant.call('state')).requests[0].state, 'reviewed')
  await manager('decision', { ...agree, target: before[1].id })
  assert.deepEqual(
    (await available()).map((r) => [r.number, r.free]),
    [['SS18', 1]],
  )
  assert.equal((await applicant.call('state')).stays[0].family, 1)
})
test('Return for correction preserves the original request and blocks duplicate moves until resolved', async () => {
  const { manager, invite, env } = await fixture()
  env.PREVIEW = '1'
  const staff = await invite('staff', 'MOVE'),
    officer = await invite('officer', 'CHECK')
  const { id } = await staff.call('request', { type: 'checkin', detail: 'ស្នើសុំស្នាក់នៅ' })
  await officer.call('decision', { id, version: 1, action: 'return' }, 400)
  await officer.call('decision', { id, version: 1, action: 'return', notes: 'បញ្ជាក់មូលហេតុ' })
  await staff.call('request', { type: 'checkin', detail: 'ស្នើសុំស្នាក់នៅ' }, 409)
  await staff.call('decision', { id, version: 2, action: 'resubmit', detail: 'ជិតកន្លែងធ្វើការ' })
  const state = await manager('state')
  const entries = state.events.filter((e) => e.req === id)
  assert.deepEqual(
    entries.map((e) => e.action),
    ['request', 'return', 'resubmit'],
  )
  assert.equal(entries[0].detail, 'ស្នើសុំស្នាក់នៅ')
  assert.equal(entries[2].detail, 'ជិតកន្លែងធ្វើការ')
  assert.equal(state.requests.find((r) => r.id === id).state, 'pending')
})

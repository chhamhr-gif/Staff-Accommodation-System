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
  'data:image/jpeg;base64,' + Buffer.from([255, 216, ...Array(120).fill(0), 255, 217]).toString('base64')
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
        headers: { cookie, origin, 'Content-Type': 'application/json', 'X-Staff-App': '1', ...extra },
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
  const invite = async (role, tag) => {
    const login = 'account.' + tag
    const proof = token()
    await manager('user', { role, username: login, name: 'Test ' + tag, emp: tag, proof })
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
    village: 'North',
    building: 'A',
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
  assert.equal((await m('decision', decision(r, 'approve', { target: b.id }), 409)).error, 'KEY_PENDING')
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
  const { manager: m, invite, client } = await fixture()
  const a = await invite('staff', 'A'),
    b = await invite('staff', 'B'),
    tech = await invite('tech', 'T')
  await m('room', {
    village: 'South',
    building: 'B',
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
  const request = { type: 'repair', item: 'Fan', detail: 'Fan stopped' }
  await a.call('request', request, 400)
  await a.call('request', { ...request, photo: jpeg })
  let state = await a.call('state')
  const pid = state.photos[0].id
  id = state.photos[0].req
  await b.call('photo/' + pid, null, 403)
  await a.call('photo/' + pid)
  await tech.call('photo/' + pid, null, 403)
  await m('decision', { id, version: 1, action: 'review' })
  await m('decision', { id, version: 2, action: 'approve', tech: tech.id })
  await tech.call('photo/' + pid)
  await tech.call('decision', { id, version: 3, action: 'accept' })
  await tech.call('decision', { id, version: 4, action: 'complete', notes: 'Fixed', photo: jpeg })
  await a.call('decision', { id, version: 5, action: 'reopen', notes: 'Not yet' })
  await tech.call('decision', { id, version: 6, action: 'complete', notes: 'Replaced', photo: jpeg })
  await a.call('decision', { id, version: 7, action: 'close' })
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
  assert.deepEqual((await svc('sync', null, 200, headers)).summary, exp.summary)
  await svc('sync/photo/' + pid, null, 200, headers)
  await svc('sync/ok', {}, 200, headers)
  assert.ok((await m('state')).sync.time)
  await m('disconnect', {})
  await svc('sync', null, 403, headers)
})

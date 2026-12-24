import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { makeDB } from '../scripts/db.mjs'
import { channel, deliver, drain } from '../server/alerts.mjs'
import { makeCard } from '../server/workflow.mjs'
import vm from 'node:vm'
import { repairSheets, repairAddon } from '../server/repair-sync.mjs'
import { renderer } from '../server/render.mjs'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url))
const fixture = `
INSERT INTO users(id,username,name,emp,role,pass,salt) VALUES('S','demo','សុខ ដារ៉ា','DEMO','staff','x','y'),('T','demotech','ជាង','DEMO-T','tech','z','w');
INSERT INTO rooms(id,village,building,number,category,capacity) VALUES('rm','V01','','SS18','shared',3);
INSERT INTO stays(id,user_id,room_id,arrival,family) VALUES('stay','S','rm','2026-04-01',1);
INSERT INTO staff_contacts(user_id,phone) VALUES('S','000000000');
INSERT INTO stay_members(stay_id,slot,name_km,name_en,relation,phone) VALUES('stay',1,'ភរិយា','Demo','wife','000000000');
INSERT INTO portraits(id,user_id,stay_id,slot,content,actor) VALUES('face','S','stay',0,X'FFFF','S');
INSERT INTO requests(id,type,user_id,stay_id,room_id,tech,state,version) VALUES('MR-OLD','repair','S','stay','rm','T','working',5);
INSERT INTO photos(id,req,stage,content) VALUES('p','MR-OLD','before',X'FFD8FFD9');
INSERT INTO audit(actor,action,ref,note) VALUES('S','request','MR-OLD','old note');
INSERT INTO settings VALUES('syncTime','1234');
INSERT INTO cleaning(id,village,planned,task,expected,planner) VALUES('C','V01','2026-12-01','Demo',6,'S');
INSERT INTO cleaning_photos(id,activity,content) VALUES('c1','C',X'00AAAA');
`
test('Migration 006 preserves every old table row and byte on a repeat upgrade, with no historical sends', async () => {
  const sql = new DatabaseSync(':memory:')
  const [base] = read('server/schema.sql').toString().split('-- Additive only.')
  const migration = read('server/migrations/006-approvals.sql').toString()
  sql.exec(base)
  sql.exec(fixture)
  const tables = sql
    .prepare("SELECT name FROM sqlite_master WHERE type='table'")
    .all()
    .map((t) => t.name)
  const snapshot = () =>
    tables.map((t) => sql.prepare('SELECT * FROM "' + t + '" ORDER BY rowid').all())
  const before = snapshot()
  assert(!tables.includes('alert_jobs'))
  sql.exec(migration)
  sql.exec(migration)
  assert.deepEqual(snapshot(), before)
  assert.deepEqual(sql.prepare('PRAGMA foreign_key_check').all(), [])
  assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM alert_jobs').get().n, 0)
  assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM maintenance_heads').get().n, 0)
  sql.close()
})
const card = makeCard(
  {
    id: 'MR-OLD',
    state: 'pending',
    type: 'repair',
    item: 'fan',
    created: '2026-12-24 06:00:00',
    detail: 'កង្ហារខូច 012345678',
  },
  { name_km: 'សុខ ដារ៉ា', position: 'hr_staff', phone: '123456789', emergency: '000000000' },
  { km: 'ភូមិស្រស់ស្រាយ រំហើយ', number: 'SS18' },
  null,
  [],
  'request',
  { before: 'p' },
)
function mock(overrides = {}, data = card) {
  const DB = makeDB()
  DB.sql.exec(fixture)
  DB.sql
    .prepare(
      "INSERT INTO alert_jobs(id,req,version,actor,kind,payload,status,destination) VALUES('job','MR-OLD',5,'T','auto',?,'queued','-777')",
    )
    .run(JSON.stringify(data))
  const calls = []
  const env = {
    DB,
    TELEGRAM_ENABLED: '1',
    TELEGRAM_GROUP_ID: '-777',
    TELEGRAM_BOT_TOKEN: 'mock',
    PUBLIC_BASE: 'https://demo.invalid',
    renderCard: async () => new Uint8Array([1, 2, 3]),
    BOT_FETCH: async (url, { body }) => {
      const method = url.split('/').pop()
      calls.push({ method, body })
      const f = overrides[method]
      if (f) return f()
      return Response.json({
        ok: true,
        result: method === 'getChat' ? { id: -777, type: 'supergroup' } : { message_id: 11 },
      })
    },
  }
  const job = () => DB.sql.prepare('SELECT * FROM alert_jobs').get()
  return { env, calls, job }
}
test('Khmer card renderer returns a real 1200 × 1500 PNG, without resident contact info', async () => {
  const render = renderer(
    read('node_modules/@resvg/resvg-wasm/index_bg.wasm'),
    ['NotoSansKhmer-Regular.ttf', 'NotoSansKhmer-Bold.ttf', 'NotoSans-Latin.ttf'].map((x) =>
      read('server/fonts/' + x),
    ),
    'data:image/png;base64,' + read('public/logo.png').toString('base64'),
  )
  const png = Buffer.from(await render(card))
  assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a')
  assert.equal(png.readUInt32BE(16), 1200)
  assert.equal(png.readUInt32BE(20), 1500)
  assert.doesNotMatch(JSON.stringify(card), /12345678|00000000|HR Officer/)
  assert.match(card.caption, /កង្ហារខូច/)
  assert.match(card.caption, /១៣:០០/)
})
test('Telegram dispatch uses a single private destination, atomic claim and immutable send snapshot', async () => {
  const { env, calls, job } = mock()
  assert.equal(channel({ ...env, TELEGRAM_GROUP_ID: '@public' }).mode, 'off')
  await deliver({ ...env, LOCAL: 'yes' }, 'job')
  await deliver({ ...env, TELEGRAM_GROUP_ID: '-778' }, 'job')
  assert.equal(calls.length, 0)
  await Promise.all([deliver(env, 'job'), deliver(env, 'job')])
  await drain(env)
  assert.deepEqual(
    calls.map((x) => x.method),
    ['getChat', 'sendPhoto'],
  )
  const form = calls[1].body
  assert.equal(form.get('chat_id'), '-777')
  assert.equal(form.get('photo').type, 'image/png')
  assert.equal(form.get('caption'), card.caption)
  assert.equal(job().status, 'sent')
  assert.equal(job().attempts, 1)
  const report = await repairSheets(env.DB)
  assert.equal(report.tabs['Telegram Log'].length, 1)
  assert.equal(report.tabs['Repair History'].length, 1)
  assert.doesNotMatch(JSON.stringify(report), /000000000|mock|12345678/)
})
test('Public group is refused, uncertain delivery is quarantined, long captions reply once', async () => {
  const pub = mock({
    getChat: () =>
      Response.json({ ok: true, result: { id: -777, type: 'supergroup', username: 'public' } }),
  })
  await deliver(pub.env, 'job')
  assert.equal(pub.job().status, 'failed')
  assert.equal(pub.calls.length, 1)
  const ambiguous = mock({
    sendPhoto: () => {
      throw Error('mock timeout')
    },
  })
  await deliver(ambiguous.env, 'job')
  assert.equal(ambiguous.job().status, 'verify')
  ambiguous.env.DB.sql.exec('UPDATE alert_jobs SET retry_at=0')
  await drain(ambiguous.env)
  assert.equal(ambiguous.calls.length, 2)
  const long = mock({}, { ...card, caption: card.caption.repeat(3) })
  await deliver(long.env, 'job')
  assert.deepEqual(
    long.calls.map((c) => c.method),
    ['getChat', 'sendPhoto', 'sendMessage'],
  )
  assert.equal(long.calls.at(-1).body.get('text'), card.caption.repeat(3))
  assert.equal(long.job().status, 'sent')
})

test('Google repair add-on uses stable keys, fills late photo links and protects prior tabs', async () => {
  const { env } = mock()
  const data = await repairSheets(env.DB)
  data.tabs['Repair Requests'][0][7] = '=Formula'
  const tabs = new Map(),
    properties = new Map()
  function addSheet(name, rows = []) {
    const id = tabs.size + 1
    const sheet = {
      rows,
      getSheetId: () => id,
      getLastRow: () => rows.length,
      getMaxRows: () => 100,
      getDataRange: () => ({ getValues: () => rows }),
      setFrozenRows() {},
      getRange(start, col, n) {
        return {
          getValues: () => rows.slice(start - 1, start - 1 + n),
          setValues(values) {
            for (const [i, row] of values.entries()) rows[start - 1 + i] = Array.from(row)
            return this
          },
          setFontWeight() {
            return this
          },
          setBackground() {
            return this
          },
          setFontColor() {
            return this
          },
        }
      },
    }
    tabs.set(name, sheet)
    return sheet
  }
  const original = addSheet('Requests', [['Existing headings'], ['Untouched']])
  const photos = addSheet('Photos', [['id'], ['p', '', '', '', '']])
  const marks = []
  const context = vm.createContext({
    BOOK: 'test',
    pull: (path, method) => {
      marks.push([path, method])
      return { getContentText: () => JSON.stringify(data) }
    },
    SpreadsheetApp: {
      openById: () => ({ getSheetByName: (name) => tabs.get(name), insertSheet: addSheet }),
      flush() {},
    },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => properties.get(k),
        setProperty: (k, v) => properties.set(k, v),
      }),
    },
  })
  vm.runInContext(repairAddon, context)
  const sync = () => vm.runInContext('syncRepairHistory()', context)
  addSheet('Telegram Log', [['Old custom sheet']])
  assert.throws(sync, /Existing sheet protected/)
  assert.equal(tabs.size, 3)
  tabs.delete('Telegram Log')
  sync()
  const requests = tabs.get('Repair Requests').rows
  assert.equal(requests[1][7], "'=Formula")
  assert.equal(requests[1][20], 'p')
  photos.rows[1][4] = 'https://drive.google.com/file/d/test'
  sync()
  assert.equal(requests[1][20], photos.rows[1][4])
  assert.deepEqual(original.rows, [['Existing headings'], ['Untouched']])
  for (const name of Object.keys(data.tabs)) assert.equal(tabs.get(name).rows.length, 2)
  assert.equal(marks.filter(([path, m]) => path === '/repairs/ok' && m === 'post').length, 2)
})
test('All ten categories and five request types map to Khmer alert details without personal profile data', async () => {
  const { damage, typesKM } = await import('../server/workflow.mjs')
  assert.equal(Object.keys(damage).length, 10)
  assert.equal(Object.keys(typesKM).length, 5)
  const room = { number: 'SS18', km: 'ភូមិស្រស់ស្រាយ រំហើយ' },
    target = { number: 'SS21', km: room.km }
  for (const type of Object.keys(typesKM)) {
    for (const item of type === 'repair' ? Object.keys(damage) : ['សម្ភារៈ']) {
      const d = makeCard(
        {
          id: 'AC-123',
          type,
          state: 'pending',
          item,
          created: '2026-12-24 00:30:00',
          detail: 'សូមជួយពិនិត្យ',
          family: 5,
        },
        { name_km: 'សុខ ដារ៉ា', position: 'hr_staff', phone: '000000000' },
        room,
        target,
        [],
        'request',
      )
      assert.ok(d.caption.includes(typesKM[type]))
      assert.doesNotMatch(d.caption, /000000000|HR|emergency|family/)
      if (type === 'repair') assert.ok(d.caption.includes(damage[item][0]))
      if (type === 'transfer') assert.ok(d.caption.includes('SS18') && d.caption.includes('SS21'))
    }
  }
})

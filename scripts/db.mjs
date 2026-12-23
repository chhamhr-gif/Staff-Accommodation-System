import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { credential, verifier } from '../server/password.mjs'
export function makeDB(path = ':memory:') {
  const sql = new DatabaseSync(path)
  sql.exec(readFileSync(new URL('../server/schema.sql', import.meta.url), 'utf8'))
  const prepare = (q) => {
    let a = []
    const f = (how) => {
      let done = 0
      let arr = []
      q.replace(/\?(\d*)/g, (_, n) => {
        if (n) done = Math.max(+n, done)
        else done++
        arr.push(a[n ? n - 1 : done - 1])
      })
      let statement = sql.prepare(q.replace(/\?\d+/g, '?'))
      return statement[how](...arr.map((v) => (v instanceof ArrayBuffer ? new Uint8Array(v) : v)))
    }
    return {
      bind(...args) {
        a = args
        return this
      },
      first: async () => f('get'),
      all: () => ({ results: f('all') }),
      run: () => ({ meta: f('run') }),
      stmt: () => (/^(SELECT|WITH)/i.test(q) ? { results: f('all') } : { meta: f('run') }),
    }
  }
  function batch(list) {
    sql.exec('BEGIN IMMEDIATE')
    try {
      const result = list.map((v) => v.stmt())
      sql.exec('COMMIT')
      return result
    } catch (e) {
      sql.exec('ROLLBACK')
      throw e
    }
  }
  return { sql, prepare, batch }
}
export async function seed(db, pepper, login, password) {
  if (db.sql.prepare('SELECT COUNT(*) AS n FROM users').get().n) return
  if (!login || !password || password.length < 12)
    throw Error(
      'Set LOCAL_ADMIN and LOCAL_PASSWORD (at least 12 characters) to initialize the development database.',
    )
  const salt = randomBytes(20).toString('hex')
  const h = await verifier(await credential(login, password), salt, pepper)
  db.sql
    .prepare(
      "INSERT INTO users(id,username,name,emp,unit,dept,role,pass,salt) VALUES('U-root',?,'HR Manager','HR-01','Central','HR','admin',?,?)",
    )
    .run(login, h, salt)
}

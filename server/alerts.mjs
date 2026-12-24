import { makeCard } from './workflow.mjs'
export function channel(env) {
  if (env.LOCAL === 'yes' || env.PREVIEW === '1')
    return { mode: 'preview', target: 'preview', label: 'ក្រុមសាកល្បងឯកជន' }
  const on =
    env.TELEGRAM_ENABLED === '1' &&
    env.TELEGRAM_BOT_TOKEN &&
    /^-\d+$/.test(env.TELEGRAM_GROUP_ID) &&
    env.renderCard &&
    /^https:\/\//.test(env.PUBLIC_BASE)
  return {
    mode: on ? 'live' : 'off',
    target: on ? env.TELEGRAM_GROUP_ID : 'off',
    label: env.TELEGRAM_LABEL || 'Staff Accommodation',
  }
}
export async function capture(one, all, r, action, extra = null) {
  const lookup = (rid) =>
    rid
      ? one('SELECT x.number,v.km FROM rooms x JOIN villages v ON x.village=v.id WHERE x.id=?', rid)
      : null
  const [person, room, target, events, photos] = await Promise.all([
    one('SELECT name,name_km,position FROM users WHERE id=?', r.user_id),
    lookup(r.room_id),
    lookup(r.target),
    all(
      'SELECT action,actor_name,created,cycle FROM request_events WHERE req=? ORDER BY version',
      r.id,
    ),
    all('SELECT id,stage FROM photos WHERE req=? ORDER BY rowid', r.id),
  ])
  if (extra) events.push(extra)
  const cycle = events.at(-1)?.cycle || 1
  const pic = (stage) => extra?.[stage] || photos.filter((p) => p.stage === stage).at(-1)?.id
  return makeCard(
    r,
    person,
    room,
    target,
    events.filter((e) => e.cycle === cycle),
    action,
    { before: pic('before'), after: pic('after') },
  )
}
export function enqueue(st, env, key, r, actor, card, kind = 'auto', reason = '') {
  const config = channel(env)
  const status = { preview: 'preview', off: 'off', live: 'queued' }[config.mode]
  return st(
    'INSERT INTO alert_jobs(id,req,version,kind,actor,reason,payload,status,destination) SELECT ?,?,?,?,?,?,?,?,? WHERE ' +
      (kind === 'auto' ? 'changes()=1' : 'EXISTS(SELECT 1 FROM requests WHERE id=? AND version=?)'),
    key,
    r.id,
    r.version,
    kind,
    actor,
    reason,
    JSON.stringify(card),
    status,
    config.target,
    ...(kind === 'auto' ? [] : [r.id, r.version]),
  )
}
export async function pngFor(env, card) {
  const file = async (id) => {
    if (!id) return null
    const photo = await env.DB.prepare('SELECT content FROM photos WHERE id=? AND req=?')
      .bind(id, card.id)
      .first()
    if (!photo) throw Error('Missing image')
    const bytes = new Uint8Array(photo.content)
    let s = ''
    for (let i = 0; i < bytes.length; i += 8192)
      s += String.fromCharCode(...bytes.subarray(i, i + 8192))
    return 'data:image/jpeg;base64,' + btoa(s)
  }
  return env.renderCard(card, await file(card.before), await file(card.after))
}
// Only the Worker knows the token and the single permitted group. Never receive URLs or files from a send request.
export async function deliver(env, key) {
  const cfg = channel(env)
  if (cfg.mode !== 'live') return
  const st = (q, ...a) => env.DB.prepare(q).bind(...a)
  const now = Date.now()
  const job = await st(
    "UPDATE alert_jobs SET status='sending',attempts=attempts+1,updated=CURRENT_TIMESTAMP,retry_at=? WHERE id=? AND destination=? AND ((status='queued' AND retry_at<=?) OR (status='failed' AND attempts<3 AND retry_at<=?)) RETURNING *",
    now + 120000,
    key,
    cfg.target,
    now,
    now,
  ).first()
  if (!job) return
  let message = '',
    failure = '',
    status = 'failed',
    wait = 60000,
    started = false
  try {
    const card = JSON.parse(job.payload)
    const api = async (method, form) => {
      form.set('chat_id', cfg.target)
      const res = await (env.BOT_FETCH || fetch)(
        'https://api.telegram.org/bot' + env.TELEGRAM_BOT_TOKEN + '/' + method,
        { method: 'POST', body: form, redirect: 'error', signal: AbortSignal.timeout(16000) },
      )
      return res.json()
    }
    const chat = await api('getChat', new FormData())
    if (
      !chat.ok ||
      !['group', 'supergroup'].includes(chat.result?.type) ||
      chat.result.username ||
      chat.result.active_usernames?.length ||
      String(chat.result.id) !== cfg.target
    )
      throw Error('Private group required')
    const png = await pngFor(env, card)
    const long = card.caption.length > 1024
    const markup = JSON.stringify({
      inline_keyboard: [
        [
          {
            text: 'បើកសំណើ',
            url: env.PUBLIC_BASE.replace(/\/$/, '') + '/#request=' + encodeURIComponent(job.req),
          },
        ],
      ],
    })
    const data = new FormData()
    data.set('photo', new Blob([png], { type: 'image/png' }), job.req + '.png')
    data.set('caption', long ? 'លេខសំណើ៖ ' + job.req : card.caption)
    data.set('reply_markup', markup)
    started = true
    const out = await api('sendPhoto', data)
    if (out.ok && out.result?.message_id) {
      message = String(out.result.message_id)
      if (long) {
        const rest = new FormData()
        rest.set('text', card.caption)
        rest.set('reply_parameters', JSON.stringify({ message_id: out.result.message_id }))
        if (!(await api('sendMessage', rest)).ok) throw Error('Partial')
      }
      status = 'sent'
    } else if (out.ok === false) {
      failure = 'TELEGRAM_' + (out.error_code || 'REJECTED')
      wait = Math.max(wait, Number(out.parameters?.retry_after || 0) * 1000)
    } else throw Error('Uncertain')
  } catch {
    status = started ? 'verify' : 'failed'
    failure = started ? 'CHECK_GROUP' : 'CHECK_CONFIG'
  }
  await env.DB.batch([
    st(
      'UPDATE alert_jobs SET status=?,updated=CURRENT_TIMESTAMP,message=?,failure=?,retry_at=? WHERE id=? AND attempts=?',
      status,
      message,
      failure,
      Date.now() + wait * job.attempts,
      key,
      job.attempts,
    ),
    st(
      'INSERT OR REPLACE INTO alert_attempts(job,attempt,status,message) VALUES(?,?,?,?)',
      key,
      job.attempts,
      status,
      message,
    ),
  ])
}
export async function drain(env) {
  if (channel(env).mode !== 'live') return
  const t = Date.now()
  await env.DB.prepare(
    "UPDATE alert_jobs SET status='verify',failure='CHECK_GROUP' WHERE status='sending' AND retry_at<?",
  )
    .bind(t)
    .run()
  const rs = await env.DB.prepare(
    "SELECT id FROM alert_jobs WHERE status IN ('queued','failed') AND retry_at<=? AND attempts<3 AND destination=? ORDER BY rowid LIMIT 5",
  )
    .bind(t, channel(env).target)
    .all()
  for (const j of rs.results) await deliver(env, j.id)
}
export async function dispatch(env, context, key) {
  if (channel(env).mode !== 'live') return
  const task = deliver(env, key).catch(() => {}) // The durable job survives delivery/connection failure.
  if (context?.waitUntil) context.waitUntil(task)
  else await task
}
export function eventStatement(st, me, r, e) {
  return st(
    'INSERT INTO request_events(id,req,version,cycle,actor,actor_name,actor_role,action,prior,state,note,tech,deadline,photo,created,detail) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,? WHERE changes()=1',
    e.id,
    r.id,
    r.version,
    e.cycle,
    me.id,
    e.actor_name,
    me.role,
    e.action,
    e.prior,
    r.state,
    e.note,
    r.tech || null,
    e.deadline || null,
    e.before || e.after || null,
    e.created,
    r.detail,
  )
}

import { roomChoice } from './allocation.mjs'
import { actionsFor, damage, damageCode, timeNow } from './workflow.mjs'
import { channel, capture, enqueue, dispatch, eventStatement, pngFor } from './alerts.mjs'
export async function requests(c) {
  const {
    env,
    context,
    me,
    op,
    b,
    st,
    all,
    one,
    db,
    hr,
    must,
    str,
    choice,
    number,
    id,
    guard,
    photoData,
    audit,
    json,
    validatePrivate,
  } = c
  const now = timeNow(),
    actor_name = me.name_km || me.name
  const addPhoto = (pid, rid, stage, value) =>
    st(
      'INSERT INTO photos(id,req,stage,content) SELECT ?,?,?,? WHERE changes()=1',
      pid,
      rid,
      stage,
      photoData(value),
    )
  const getKey = () => {
    const k = str(b.key, 64)
    must(/^[a-zA-Z0-9_-]{12,64}$/.test(k))
    return k
  }
  const commit = async (list, r, e, notify) => {
    list.push(eventStatement(st, me, r, e))
    list.push(
      st(
        'INSERT INTO audit(actor,action,ref,note,created) SELECT ?,?,?,?,? WHERE changes()=1',
        me.id,
        e.action,
        r.id,
        e.note,
        e.created,
      ),
    )
    const key = 'auto-' + e.id
    if (notify) list.push(enqueue(st, env, key, r, me.id, await capture(one, all, r, e.action, e)))
    const rs = await db.batch(list)
    must(rs[0].meta.changes === 1, 'STALE', 409)
    if (notify) await dispatch(env, context, key)
    return json({ ok: true, id: r.id, state: r.state })
  }
  if (op === 'request') {
    const key = b.key ? getKey() : null
    if (key) {
      const old = await one('SELECT req FROM request_receipts WHERE actor=? AND key=?', me.id, key)
      if (old) return json({ ok: true, id: old.req })
    }
    const type = choice(b.type, ['checkin', 'transfer', 'checkout', 'repair', 'replace'])
    const uid = hr && b.user_id ? str(b.user_id) : me.id
    const current = await one('SELECT * FROM stays WHERE user_id=? AND departure IS NULL', uid)
    must(type === 'checkin' ? !current : !!current, 'STAY')
    const fix = ['repair', 'replace'].includes(type),
      allocation = ['checkin', 'transfer'].includes(type)
    if (['checkin', 'checkout', 'transfer'].includes(type))
      must(
        !(await one(
          "SELECT 1 FROM requests WHERE user_id=? AND type IN ('checkin','checkout','transfer') AND state='correction'",
          uid,
        )),
        'DUPLICATE',
        409,
      )
    const target = allocation && b.target ? str(b.target) : null
    if (target) {
      const room = await one('SELECT * FROM occupancy WHERE id=?', target)
      guard(
        room &&
          room.available &&
          (hr ||
            (current &&
              (await one(
                'SELECT id FROM rooms WHERE id=? AND village=?',
                current.room_id,
                room.village,
              )))),
      )
      must(target !== current?.room_id, 'STAY')
    }
    const family = allocation ? number(b.family ?? 0, 0, 30) : current.family
    const private_use = allocation ? number(b.private_use ?? 0, 0, 1) : 0
    if (private_use) guard(hr)
    if (allocation) await validatePrivate(uid, private_use, family, target)
    const code = damageCode(b.item)
    if (type === 'repair') must(code, 'CATEGORY')
    const item = type === 'repair' ? damage[code][0] : fix ? str(b.item, 90) : ''
    const r = {
      id: id(fix ? 'MR-' : 'AC-'),
      type,
      user_id: uid,
      stay_id: current?.id || null,
      room_id: current?.room_id || null,
      target,
      family,
      item,
      detail: str(b.detail || '', 500, !fix),
      private_use,
      created: now,
      version: 1,
      state: 'pending',
    }
    const list = [
      st(
        'INSERT INTO requests(id,type,user_id,stay_id,room_id,target,family,item,detail,private_use,created) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
        r.id,
        type,
        uid,
        r.stay_id,
        r.room_id,
        target,
        family,
        item,
        r.detail,
        private_use,
        now,
      ),
    ]
    if (key)
      list.push(st('INSERT INTO request_receipts(actor,key,req) VALUES(?,?,?)', me.id, key, r.id))
    const e = {
      id: id('EV-'),
      actor_name,
      cycle: 1,
      action: 'request',
      created: now,
      prior: '',
      note: '',
    }
    if (fix) {
      e.before = id('P-')
      list.push(addPhoto(e.before, r.id, 'before', b.photo))
    }
    return commit(list, r, e, true)
  }
  if (['alertPreview', 'remind', 'alertRetry'].includes(op)) guard(hr)
  if (op === 'alertRetry') {
    const job = await one('SELECT * FROM alert_jobs WHERE id=?', str(b.job))
    must(
      job?.status === 'failed' &&
        channel(env).mode === 'live' &&
        job.destination === channel(env).target &&
        job.retry_at <= Date.now(),
      'STALE',
      409,
    )
    await db.batch([
      st("UPDATE alert_jobs SET status='queued',retry_at=0 WHERE id=? AND status='failed'", job.id),
      audit('retry', job.req),
    ])
    await dispatch(env, context, job.id)
    return json({ ok: true })
  }
  const rid = str(b.id)
  const r = await one('SELECT * FROM requests WHERE id=?', rid)
  must(r, 'MISSING', 404)
  if (op === 'alertPreview' || op === 'remind') {
    let card
    if (b.job && op === 'alertPreview') {
      const job = await one('SELECT payload FROM alert_jobs WHERE id=? AND req=?', str(b.job), rid)
      must(job, 'MISSING', 404)
      card = JSON.parse(job.payload)
    } else card = await capture(one, all, r, 'manual')
    if (op === 'alertPreview') {
      if (b.png && env.renderCard)
        return new Response(await pngFor(env, card), {
          headers: { 'Content-Type': 'image/png', 'Cache-Control': 'private,no-store' },
        })
      return json({ card })
    }
    must(channel(env).mode !== 'off', 'DISCONNECTED')
    const key = 'manual-' + me.id + '-' + getKey()
    must(b.version === r.version, 'STALE', 409)
    const reason = str(b.reason, 160)
    if (!(await one('SELECT id FROM alert_jobs WHERE id=?', key))) {
      const rs = await db.batch([
        enqueue(st, env, key, r, me.id, card, 'manual', reason),
        st(
          "INSERT INTO audit(actor,action,ref,note) SELECT ?,'remind',?,? WHERE changes()=1",
          me.id,
          r.id,
          reason,
        ),
      ])
      must(rs[0].meta.changes === 1, 'STALE', 409)
      await dispatch(env, context, key)
    }
    return json({ ok: true })
  }
  const a = str(b.action)
  must(r.version === b.version, 'STALE', 409)
  guard(actionsFor(r, me).includes(a))
  const last = await one(
    'SELECT cycle,actor,action FROM request_events WHERE req=? ORDER BY version DESC LIMIT 1',
    rid,
  )
  const note = str(b.notes || '', 500, true)
  const e = {
    id: id('EV-'),
    actor_name,
    cycle: (last?.cycle || 1) + (a === 'reopen' ? 1 : 0),
    action: a,
    created: now,
    prior: r.state,
    note,
  }
  const fix = ['repair', 'replace'].includes(r.type)
  const techOK = async (tech) =>
    must(
      await one(
        "SELECT id FROM users WHERE id=? AND active=1 AND role='tech' AND id NOT IN (SELECT user_id FROM maintenance_heads)",
        tech,
      ),
      'TECH',
    )
  const states = {
    cancel: 'cancelled',
    review: 'reviewed',
    approve: 'closed',
    return: 'correction',
    resubmit: 'pending',
    reject: 'rejected',
    assign: 'assigned',
    reassign: 'assigned',
    accept: 'working',
    complete: 'done',
    reopen: 'pending',
    close: 'closed',
  }
  r.state = states[a]
  if (['return', 'reject', 'complete', 'reopen', 'reassign'].includes(a)) must(note, 'REASON')
  if (a === 'resubmit') {
    r.detail = str(b.detail, 500)
    if (fix && b.photo) e.before = id('P-')
    if (r.type === 'repair' && b.item) {
      const code = damageCode(b.item)
      must(code, 'CATEGORY')
      r.item = damage[code][0]
    }
  }
  if (a === 'approve') {
    if (r.type === 'repair') {
      // Legacy reviewed repairs must also have an officer inspection.
      const check =
        (await one(
          "SELECT actor,actor_role as role FROM request_events WHERE req=? AND version=? AND action='review'",
          rid,
          r.version,
        )) ||
        (await one(
          "SELECT a.actor,u.role FROM audit a JOIN users u ON a.actor=u.id WHERE a.ref=? AND a.action='review' ORDER BY a.id DESC LIMIT 1",
          rid,
        ))
      must(
        check?.role === 'officer' && check.actor !== me.id && check.actor !== r.user_id,
        'RECHECK',
        409,
      )
      r.tech = null
      r.state = 'approved'
    } else if (r.type === 'replace') {
      r.tech = str(b.tech)
      await techOK(r.tech)
      r.state = 'assigned'
    } else if (r.type !== 'checkout') {
      const target = str(b.target || r.target)
      must(target !== r.room_id, 'STAY')
      r.private_use = number(b.private_use ?? r.private_use, 0, 1)
      await validatePrivate(r.user_id, r.private_use, r.family, target)
      const room = await one(
        'SELECT o.* FROM occupancy o JOIN villages v ON o.village=v.id WHERE o.id=? AND v.active=1',
        target,
      )
      const village = b.villageFilter === undefined ? room?.village : str(b.villageFilter, 12)
      must(room && room.village === village, 'VILLAGE', 409)
      must(
        roomChoice(room, {
          village,
          currentRoom: r.room_id,
          family: r.family,
          privateUse: r.private_use,
        }),
        'FULL',
        409,
      )
      r.target = target
    }
  }
  if (['assign', 'reassign'].includes(a)) {
    const tech = str(b.tech)
    await techOK(tech)
    must(tech !== r.tech, 'TECH')
    e.deadline = str(b.deadline, 10)
    must(
      /^\d{4}-\d{2}-\d{2}$/.test(e.deadline) &&
        Number.isFinite(Date.parse(e.deadline)) &&
        new Date(e.deadline).toISOString().slice(0, 10) === e.deadline &&
        e.deadline >= new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10),
      'DEADLINE',
    )
    r.tech = tech
  }
  if (a === 'complete') e.after = id('P-')
  if (a === 'reopen') {
    r.tech = null
    if (b.photo) e.before = id('P-')
  }
  r.version++
  const list = [
    st(
      'UPDATE requests SET state=?,tech=?,target=?,private_use=?,notes=?,updated=?,version=version+1,detail=?,item=? WHERE id=? AND version=?',
      r.state,
      r.tech,
      r.target,
      r.private_use,
      note || r.notes,
      now,
      r.detail,
      r.item,
      rid,
      b.version,
    ),
  ]
  if (e.before || e.after)
    list.push(addPhoto(e.before || e.after, rid, e.before ? 'before' : 'after', b.photo))
  return commit(list, r, e, ['review', 'approve', 'complete', 'reopen', 'resubmit'].includes(a))
}

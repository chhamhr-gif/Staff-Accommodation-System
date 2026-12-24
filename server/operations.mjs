import { positions, positionCode, residentTypes } from './housing.mjs'
export const khDay = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10)
export const withName = (u, km) =>
  u?.[km ? 'name_km' : 'name_en'] || u?.name || u?.name_km || u?.name_en || ''
export const cleanStatus = (c, today = khDay()) =>
  c.actual
    ? c.actual > c.planned
      ? 'late'
      : c.actual < c.planned
        ? 'early'
        : 'done'
    : c.planned < today
      ? 'overdue'
      : c.planned === today
        ? 'today'
        : 'planned'
export const difference = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / 86400000)
export const cleanColumns = [
  'Activity ID',
  'Village ID',
  'Village (Khmer)',
  'Village (English)',
  'Planned date',
  'Planned activity',
  'Planned participants',
  'Actual date',
  'Actual activity',
  'Actual participants',
  'People difference',
  'Days late (+) / early (-)',
  'Status',
  'Notes',
  'Photo count',
  'Photo references',
  'Planned by',
  'Recorded by',
  'Last update (ICT)',
]
export function cleanRows(activities, photos, villages, users, today = khDay(), base = '') {
  return activities.map((c) => {
    const pics = photos.filter((p) => p.activity === c.id)
    return [
      c.id,
      c.village,
      villages[c.village]?.km,
      villages[c.village]?.en,
      c.planned,
      c.task,
      c.expected,
      c.actual,
      c.completed,
      c.participants,
      c.actual ? c.participants - c.expected : null,
      c.actual ? difference(c.actual, c.planned) : null,
      cleanStatus(c, today),
      c.notes,
      pics.length,
      pics.map((p) => p.drive_url || (base ? base + '/api/cleanPhoto/' + p.id : p.id)).join(' | '),
      users[c.planner]?.emp,
      users[c.reporter]?.emp,
      c.updated
        ? new Date(Date.parse(c.updated.replace(' ', 'T') + 'Z') + 25200000)
            .toISOString()
            .slice(0, 19)
            .replace('T', ' ')
        : '',
    ]
  })
}

export async function operate(
  op,
  b,
  { db, me, must, str, number, choice, one, st, audit, id, photoData, json, resident },
) {
  const label = (rid, kind) =>
    st('INSERT OR REPLACE INTO room_labels(room_id,kind,actor) VALUES(?,?,?)', rid, kind, me.id)
  const done = async (list, ref, note = '') => {
    await db.batch([...list, audit(op, ref, note)])
    return json({ ok: true, ref })
  }
  if (op === 'roomKind') {
    const rid = str(b.room),
      kind = choice(b.kind, ['couple', 'shared'])
    const r = await one('SELECT * FROM occupancy WHERE id=?', rid)
    must(r?.used && !r.private_use, 'STAY')
    return done([label(rid, kind)], rid, kind)
  }
  if (op === 'placement') {
    const type = choice(b.type, ['checkin', 'transfer', 'checkout'])
    const entering = type === 'checkin',
      leaving = type === 'checkout'
    const target = leaving ? null : str(b.target)
    const source = entering
      ? null
      : await one('SELECT * FROM stays WHERE id=? AND departure IS NULL', str(b.stay_id))
    must(entering || (source && source.room_id !== target), 'STALE', 409)
    const room = target ? await one('SELECT * FROM occupancy WHERE id=?', target) : null
    const kind = leaving ? 'shared' : choice(b.kind || 'shared', ['shared', 'couple', 'private'])
    const people = entering ? b.people : [{ id: source.user_id }]
    must(Array.isArray(people) && people.length >= 1 && people.length <= 200)
    const family = entering ? number(b.family ?? 0, 0, 30) : source.family
    must(!family || people.length === 1)
    const reason = str(b.detail || '', 500, entering)
    if (!leaving) {
      must(room?.available && room.free >= people.length + family, 'FULL', 409)
      if (kind === 'couple') must(room.used + people.length + family === 2, 'PAIR')
      if (kind === 'private')
        must(room.used === 0 && people.length === 1 && !family, 'PRIVATE_BUSY', 409)
    }
    const statements = []
    const online = people.filter((p) => p?.id).map((p) => str(p.id))
    must(new Set(online).size === online.length, 'DUPLICATE', 409)
    for (const p of people) {
      must(p && typeof p === 'object')
      let uid = p.id
      if (!uid) {
        must(entering)
        const km = str(p.name_km || '', 96, true),
          en = str(p.name_en || '', 96, true)
        must(km || en, 'RESIDENT_NAME')
        uid = id('U-')
        // A resident record carries no usable sign-in secret. Only a manager can issue one.
        statements.push(
          st(
            `INSERT INTO users(id,username,emp,name,name_km,name_en,role,pass,salt,resident_type,position)
        VALUES(?,?,?,?,?,?,'staff','!',?,?,?)`,
            uid,
            id('resident.'),
            str(p.emp, 40),
            km || en,
            km,
            en,
            id(),
            choice(p.resident_type, Object.keys(residentTypes)),
            choice(positionCode(p.position || 'general'), Object.keys(positions)),
          ),
        )
      }
      const ref = id('AC-')
      // Reuse the protected move trigger, including its active-stay, capacity and key checks.
      statements.push(
        st(
          `INSERT INTO requests(id,user_id,type,stay_id,room_id,target,family,private_use,detail,state)
        VALUES(?,?,?,?,?,?,?,?,?,'reviewed')`,
          ref,
          uid,
          type,
          source?.id || null,
          source?.room_id || null,
          target,
          family,
          kind === 'private' ? 1 : 0,
          reason,
        ),
        st("UPDATE requests SET state='closed',version=version+1 WHERE id=?", ref),
        audit('placement', ref, kind),
      )
      if (entering) {
        if (p.profile) statements.push(...resident.details(uid, ref, 0, p.profile))
        if (family) {
          must(Array.isArray(b.members) && b.members.length === family, 'FAMILY_INFO')
          if (kind === 'couple')
            must(['husband', 'wife'].includes(b.members[0]?.relation), 'FAMILY_INFO')
          b.members.forEach((member, index) =>
            statements.push(...resident.details(uid, ref, index + 1, member)),
          )
        }
      }
    }
    if (!leaving && kind !== 'private') statements.push(label(target, kind))
    await db.batch(statements)
    return json({ ok: true, room: target || source.room_id })
  }
  const date = (d) => {
    must(
      typeof d === 'string' &&
        /^(19|20|21)\d\d-\d\d-\d\d$/.test(d) &&
        Number.isFinite(Date.parse(d)) &&
        new Date(d).toISOString().slice(0, 10) === d,
    )
    return d
  }
  if (op === 'cleanPlan') {
    const village = str(b.village, 12),
      ref = id('CL-')
    must(await one('SELECT id FROM villages WHERE active=1 AND id=?', village), 'VILLAGE')
    return done(
      [
        st(
          'INSERT INTO cleaning(id,village,planned,task,expected,planner) VALUES(?,?,?,?,?,?)',
          ref,
          village,
          date(b.planned),
          str(b.task, 200),
          number(b.expected, 1, 1000000),
          me.id,
        ),
      ],
      ref,
    )
  }
  if (op === 'cleanActual') {
    const rid = str(b.id),
      actual = date(b.actual)
    must(actual <= khDay(), 'FUTURE')
    const photos = b.photos || []
    must(Array.isArray(photos) && photos.length <= 6, 'PHOTO')
    const statements = [
      st(
        `UPDATE cleaning SET actual=?,completed=?,participants=?,notes=?,reporter=?,version=version+1,updated=CURRENT_TIMESTAMP WHERE id=? AND version=?`,
        actual,
        str(b.completed, 200),
        number(b.participants, 1, 1000000),
        str(b.notes || '', 500, true),
        me.id,
        rid,
        number(b.version, 1, 1e9),
      ),
    ]
    for (const data of photos)
      statements.push(
        st(
          'INSERT INTO cleaning_photos(id,activity,content) SELECT ?,?,? WHERE changes()=1',
          id('CP-'),
          rid,
          photoData(data),
        ),
      )
    statements.push(
      st("INSERT INTO audit(actor,action,ref) SELECT ?,'cleanActual',? WHERE changes()=1", me.id, rid),
    )
    const result = await db.batch(statements)
    must(result[0].meta.changes === 1, 'STALE', 409)
    return json({ ok: true })
  }
  must(false, 'MISSING', 404)
}

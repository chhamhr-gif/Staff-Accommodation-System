import { telephone, relations } from './contact.mjs'

export async function directory(all) {
  const [contacts, members, pictures] = await Promise.all([
    all('SELECT user_id,phone,emergency,expected_file FROM staff_contacts'),
    all('SELECT stay_id,slot,name_km,name_en,relation,phone,emergency FROM stay_members ORDER BY slot'),
    all(
      'SELECT id,user_id,stay_id,slot,created,archived,reason,drive_id FROM portraits ORDER BY created DESC',
    ),
  ])
  return { contacts, members, pictures }
}
export function residentService({ st, one, id, me, must, number, str, choice, photoData, change }) {
  function phone(value, optional = false) {
    if (optional && (!value || value === '')) return ''
    const n = telephone(value)
    must(n, 'BAD_PHONE')
    return n
  }
  function details(user, stay, slot, person, { photoOnly = false, account = false } = {}) {
    const list = []
    must(person && typeof person === 'object')
    if (!photoOnly) {
      const personal = phone(person.phone, account),
        emergency = phone(person.emergency, slot !== 0 || account)
      if (slot === 0)
        list.push(
          st(
            `INSERT INTO staff_contacts(user_id,phone,emergency) VALUES(?,?,?)
   ON CONFLICT(user_id) DO UPDATE SET phone=excluded.phone,emergency=excluded.emergency`,
            user,
            personal,
            emergency,
          ),
        )
      else {
        const km = str(person.name_km || '', 96, true),
          en = str(person.name_en || '', 96, true)
        must(km || en, 'FAMILY_INFO')
        const role = choice(person.relation, Object.keys(relations))
        list.push(
          st(
            `INSERT INTO stay_members(stay_id,slot,name_km,name_en,relation,phone,emergency) VALUES(?,?,?,?,?,?,?)
    ON CONFLICT(stay_id,slot) DO UPDATE SET name_km=excluded.name_km,name_en=excluded.name_en,relation=excluded.relation,phone=excluded.phone,emergency=excluded.emergency`,
            stay,
            slot,
            km,
            en,
            role,
            personal,
            emergency,
          ),
        )
      }
    }
    if (person.image) {
      const bytes = photoData(person.image)
      list.push(
        st(
          "UPDATE portraits SET archived=CURRENT_TIMESTAMP,reason='replaced' WHERE user_id=? AND slot=? AND archived IS NULL",
          user,
          slot,
        ),
        st(
          'INSERT INTO portraits(id,user_id,stay_id,slot,content,actor) VALUES(?,?,?,?,?,?)',
          id('PP-'),
          user,
          stay,
          slot,
          bytes,
          me.id,
        ),
      )
    }
    return list
  }
  async function edit(b, photoOnly) {
    const user = str(b.uid),
      slot = number(b.slot ?? 0, 0, 30)
    const row = await one(
      `SELECT u.id,s.id AS stay,s.family FROM users u LEFT JOIN stays s ON s.user_id=u.id AND s.departure IS NULL WHERE u.id=?`,
      user,
    )
    must(row && (row.stay || '') === (b.stay_id || '') && slot <= (row.family || 0), 'STALE', 409)
    if (photoOnly) {
      must(b.image && slot === 0)
      must(
        !(await one('SELECT id FROM portraits WHERE archived IS NULL AND user_id=? AND slot=0', user)),
        'DUPLICATE',
        409,
      )
      const [insert] = details(user, row.stay, slot, b, { photoOnly: true }).slice(-1)
      return change([insert], user, 'bulk photo')
    }
    return change(details(user, row.stay, slot, b), row.stay || user, 'slot ' + slot)
  }
  return { details, edit }
}
